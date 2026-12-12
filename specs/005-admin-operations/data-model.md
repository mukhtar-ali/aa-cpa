# Data Model: Admin Operations and Compliance Upgrades

**Feature**: `005-admin-operations` | Prisma models in `apps/api/prisma/schema.prisma`; Zod contracts in
`packages/shared/src/validations/`. All ids UUID; all times UTC.

## AuditEvent (new, Story 1)

| Field | Type | Rules |
| --- | --- | --- |
| id | String uuid | |
| at | DateTime | default now; indexed |
| actorId | String? | null for `system` / `anonymous` |
| actorName | String(100) | snapshot at write time (deleted users stay readable) |
| actorKind | enum `user \| system \| anonymous` | |
| action | String(60) | dotted, from the closed list in `contracts/api-additions.md` (e.g. `cv.view`, `content.publish`) |
| targetType | String(40) | `service`, `sector`, `article`, `author`, `article_category`, `job`, `job_department`, `section`, `estimator`, `office`, `testimonial`, `client_logo`, `credential`, `faq`, `lead`, `application`, `user`, `redirect`, `settings`, `media`, `revision`, `system`, `audit`, `privacy` (PDPL export/erasure; `targetId` = email hash) |
| (redaction group) | — | not stored; maps `targetType` to the allow-list in `audit-redaction.ts`: content types → `content`; `section` → `section`; `estimator` → `estimator`; `settings`, `system` → `settings`; `lead`, `application`, `user`, `redirect`, `media`, `revision`, `audit`, `privacy` → their own lists (`privacy`: no `changes`, meta only) |
| targetId | String(64)? | entity id or section key |
| targetLabel | String(200)? | readable label; never a person's name for leads/applications (short id instead) |
| changes | Json? | `{ field: { from, to } }` for allow-listed fields only |
| meta | Json? | extra non-personal context (e.g. `{ count }` for bulk, `{ erasureLogId, emailHash }`) |
| ipAddress | String(45)? | |
| requestId | String(36)? | ties interceptor and explicit events of one request |

Indexes: `(at)`, `(actorId, at)`, `(action, at)`, `(targetType, targetId, at)`.
Append-only (research R4). Retention 5 years (FR-008).

## PreviewDraft (new, Story 3)

| Field | Type | Rules |
| --- | --- | --- |
| id | String uuid | carried in the preview token as `draftId` |
| sectionType | String(100) | one of the previewable section types |
| data | Json | validated with that section's schema before storing |
| createdById | String | |
| expiresAt | DateTime | now + 30 min; expired rows deleted by cron |

## System settings (new section type `system-settings`, Stories 4 and 6)

Stored as a `Section` row (existing model) with:

```text
maintenance: { enabled: boolean, messageAr: string, messageEn: string, endsAt: ISO date | null, changedById, changedAt }
followUp:    { whatsappAr, whatsappEn, emailSubjectAr, emailSubjectEn, emailBodyAr, emailBodyEn }   // {name}, {service}
```

Maintenance state machine: `off → on (confirmed) → off (manual)`; `on` with `endsAt` in the past reads as `off`
(public endpoint and admin screen, which shows "Ended at …"); the next save clears `endsAt`.

## LeadActivity (new, Story 6)

| Field | Type | Rules |
| --- | --- | --- |
| id | String uuid | |
| leadId | String → Contact (cascade delete) | erasure of a lead deletes its activity |
| type | enum `status \| assignment \| note \| follow_up` | |
| from | String(100)? | previous status / assignee id |
| to | String(100)? | new status / assignee id / channel (`whatsapp \| email`) |
| actorId | String? → User (set null) | |
| actorName | String(100) | snapshot at write time, so a deleted admin stays readable (FR-025) |
| at | DateTime | indexed with leadId |

Applications keep their history in `AuditEvent`: every status or assignment change, single or bulk, writes one
`application.update` event per application (a bulk action also writes one `application.bulk_update` summary with
`{ count, ids }`); no separate table.

## MediaAsset (new, Story 8)

**MediaAsset**: `id`, `url` (unique), `storageKey`, `fileName`, `mimeType`, `width?`, `height?`, `sizeBytes`, `altAr`,
`altEn`, `uploadedById?`, `createdAt`. Only public images; never private uploads.

**Usages are not stored** (changed while building B7, replaces the planned `MediaUsage` table): they are read from the
content each time the library is read, so they cannot go stale. Each is `{ entityType, entityId, label, fieldPath,
altOverridden }`; `altOverridden` is true when the place's description differs from the library's and is not empty.

Rules: an asset with usages cannot be deleted; a description change is copied into every place that is not overridden.

## ContentRevision (new, Story 9)

| Field | Type | Rules |
| --- | --- | --- |
| id | String uuid | |
| entityType | String(20) | `section` for now |
| entityKey | String(100) | `legal-privacy`, `legal-terms`, `legal-accessibility`, `estimator-config` |
| data | Json | full snapshot after the save |
| actorId | String? | |
| actorName | String(100)? | name at save time; empty for the content as it was before history started |
| createdAt | DateTime | indexed with entityKey |
| restoredFromId | String? | set when this revision was created by a restore |

Newest 50 per `entityKey` kept; older pruned on write. The first save of content that existed before history
started also keeps what it replaces (added while building B8).

## User (changed, Story 10)

- `adminLanguage` enum `Language` (`ar | en`), default `ar` for new users; the migration sets `en` for every user that
  exists when it runs (decided 2026-12-10).

## Reorder request (changed contract, Story 2)

`{ items: { id, order }[], expected?: string[] }`; `expected` mismatch → 409 with the current ordered ids.

## Permissions (changed, `packages/shared/src/enums/premissions.enum.ts`)

`admin_portal.audit.view`, `admin_portal.audit.export`, `admin_portal.system.control`, `admin_portal.media.manage`.
