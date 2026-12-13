# API Additions (005)

**Feature**: `005-admin-operations`. Same conventions as 002/004: Zod schemas in `@repo/shared`, paths in
`packages/shared/src/utils/endpoint.ts`, admin routes behind `AuthGuard` + `PermissionsGuard`, errors localised by
`Accept-Language`.

## Shared schemas (`packages/shared/src/validations/`)

| File | Exports |
| --- | --- |
| `audit.schema.ts` (new) | `AuditActionEnum`, `AuditEventSchema`, `AuditQuerySchema { actorId?, action?, targetType?, targetId?, q?, from?, to?, cursor?, limit≤100 }`, `AuditPageSchema { items, nextCursor }` |
| `reorder.schema.ts` (new) | `ReorderRequestSchema { items: { id, order }[] (1..500), expected?: string[] }`, `ReorderConflictSchema { currentIds: string[] }` |
| `preview.schema.ts` (changed) | `PreviewDraftRequestSchema { sectionType, data, lang }`, `PreviewDraftResponseSchema { url, expiresAt }` |
| `system.schema.ts` (new) | `MaintenanceSettingsSchema`, `MaintenancePublicSchema { enabled, message, endsAt }`, `FollowUpTemplatesSchema`, `RefreshResultSchema { ok, deliveredAt?, error? }` |
| `bulk.schema.ts` (new) | `BulkLeadUpdateSchema { ids (1..200), status?, assignedToId? }` (at least one change), `BulkApplicationUpdateSchema { ids, status }`, `BulkResultSchema { results: { id, ok, error? }[] }` |
| `lead.schema.ts` (changed) | `LeadActivitySchema`, `LeadFollowUpSchema { channel: 'whatsapp' \| 'email' }` |
| `media.schema.ts` (new) | `MediaAssetSchema` (with `usages`), `MediaQuerySchema { q?, unused?, cursor? }`, `MediaAltUpdateSchema { altAr, altEn }`, `MediaAltUpdateResultSchema { updated, keptOverride }` |
| `revision.schema.ts` (new) | `RevisionSummarySchema`, `RevisionDetailSchema`, `RevisionRestoreResultSchema` |
| `user.schema.ts` (changed) | `adminLanguage: 'ar' \| 'en'` in the `GET /api/auth/me` response; `UpdateLanguageSchema { adminLanguage }` |

## Audit actions (closed list, `AuditActionEnum`)

`auth.sign_in.success`, `auth.sign_in.failure` (read from `LoginAttempt`), `cv.view`, `cv.download`,
`privacy.export`, `privacy.erase`, `estimator.update`, `content.create`, `content.update`, `content.delete`,
`content.publish`, `content.unpublish`, `content.reorder`, `section.update` (every other section type; estimator
pricing is `estimator.update`), `revision.restore`, `user.create`,
`user.update`, `user.deactivate`, `user.delete`, `user.permissions`, `redirect.create`, `redirect.update`,
`redirect.delete`, `redirect.import`, `settings.update` (settings sections: email, notifications, spam, global SEO, system, website info),
`system.maintenance_on`, `system.maintenance_off`,
`system.refresh`, `lead.update`, `lead.bulk_update`, `application.update`, `application.bulk_update`, `media.delete`,
`media.alt_update`, `audit.export`, `audit.prune`, `admin.write` (interceptor fallback for any write without a
specific action).

## Admin endpoints

| Method & path | Permission | Notes |
| --- | --- | --- |
| GET `/api/admin/audit` | `admin_portal.audit.view` | `AuditQuerySchema` → `AuditPageSchema`; cursor by `(at, id)` |
| GET `/api/admin/audit/:id` | `admin_portal.audit.view` | full event with `changes` |
| GET `/api/admin/audit/export.csv` | `admin_portal.audit.export` | same filters; writes `audit.export` |
| PUT `/api/admin/{services,sectors,offices,testimonials,client-logos,credentials,faqs}/reorder` (exists) | existing update permission | body gains optional `expected`; 409 `ReorderConflictSchema` on mismatch; writes `content.reorder` |
| POST `/api/admin/preview-drafts` | update permission of that section | validates with the section schema (422 with the same errors as save); returns preview URL |
| GET `/api/admin/system/settings` · PUT `/api/admin/system/maintenance` | `admin_portal.system.control` (`manage_content` does not substitute) | audited on/off; `system-settings` is refused (403) on the generic `/api/admin/sections/:type` routes |
| GET `/api/admin/system/follow-up-templates` | `admin_portal.leads.view` or `admin_portal.settings.notifications` | `FollowUpTemplatesSchema`; used by the leads screen to fill greetings |
| PUT `/api/admin/system/follow-up-templates` | `admin_portal.settings.notifications` | writes `settings.update` |
| POST `/api/admin/system/refresh` | `admin_portal.system.control` | `RefreshResultSchema`; waits ≤ 10 s |
| POST `/api/admin/leads/bulk` | `admin_portal.leads.update` | `BulkResultSchema`, partial success; one `lead.update` audit event and one activity per lead, plus one `lead.bulk_update` summary |
| GET `/api/admin/leads/:id/activity` | `admin_portal.leads.view` | activity + legacy notes merged, newest first |
| POST `/api/admin/leads/:id/follow-up` | `admin_portal.leads.update` | writes activity; returns nothing (client builds link) |
| POST `/api/admin/applications/bulk` | `admin_portal.applications.update` | statuses: `shortlisted`, `rejected`, plus any `JobApplicationStatus`; one `application.update` per application plus one `application.bulk_update` summary |
| GET `/api/admin/applications/:id/resume?disposition=inline` (exists, new param) | `admin_portal.applications.view` | inline → `cv.view`, else `cv.download`; PDF only for inline (415 otherwise); the inline file response allows framing by the admin origin only |
| GET `/api/admin/media` · GET `/api/admin/media/:id` | `admin_portal.media.view`, or any content create/update permission for the picker (read only) | |
| PATCH `/api/admin/media/:id` | `admin_portal.media.update` | alt update + propagation result |
| DELETE `/api/admin/media/:id` | `admin_portal.media.delete` | 409 with usages when in use |
| GET `/api/admin/revisions/:entityKey` · GET `/api/admin/revisions/:entityKey/:id` | update permission of that entity | |
| POST `/api/admin/revisions/:entityKey/:id/restore` | update permission of that entity | 422 when the snapshot no longer validates |
| POST `/api/auth/update-language` (new, alongside `update-full-name` and `change-username` in `auth.controller.ts`) | signed in | `UpdateLanguageSchema`; saves the caller's own language only |

## Public endpoints

| Method & path | Response | Notes |
| --- | --- | --- |
| GET `/api/site/maintenance` | `MaintenancePublicSchema` | `?lang=`; `enabled` false after `endsAt`; `Cache-Control: no-store` (excluded from the `/api/site/` public cache header); web caches 30 s, tag `maintenance` |
| GET `/api/pages/:key`, `/api/pages/legal/:key`, `/api/site/*` (exist) | unchanged | with a valid preview token carrying `draftId` for that section, the draft data is served |

## Web (`apps/web`) changes: the only public-site changes

- `src/lib/preview.ts` (B3): the token payload accepts `draftId`.
- `proxy.ts` (B4): maintenance from `/api/site/maintenance` (env still forces on); bypass only with a verified,
  unexpired `cpa_preview_token` cookie, never the `cpa_preview` flag cookie.
- API client: every fetch also tagged `site` (for "Refresh public site").
- Maintenance page shows the CMS message in the page language when one is set.
