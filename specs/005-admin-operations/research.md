# Research: Admin Operations and Compliance Upgrades

**Feature**: `005-admin-operations` | **Date**: 2026-12-10 | Facts below were read from the code on this date.

## R1. Audit trail: one table, two ways of writing

**Decision**: New append-only `AuditEvent` table. Writes come from (a) a global `AuditOnWriteInterceptor` that records
every successful admin write (actor, method, route, target id, result) the same way `RevalidateOnWriteInterceptor`
(`apps/api/src/outbox/revalidate-on-write.interceptor.ts`) already queues revalidation for every admin write, and
(b) explicit `AuditService.record()` calls inside services for the events that need before/after values or must fail
closed: CV view/download, PDPL export/erasure, estimator pricing, publish/unpublish/delete, permission changes,
maintenance, refresh, revision restore, bulk changes, media deletion, and content create/update (so every content
event has a readable label and before/after values, FR-002). Explicit calls run in the same database
transaction as the change; if the audit insert fails, the change rolls back (spec edge case "fail closed"). Sign-in
attempts keep `LoginAttempt` as is (the lockout depends on it, and failures there must not block sign-in).

**System settings are not a generic section (fix S1)**: `system-settings` is stored as a `Section` row but is
excluded from the generic `GET`/`PUT /api/admin/sections/:type` routes (`admin-section.controller.ts`), whose
permission check falls back to `site_content.update` and treats `manage_content` as covering everything. It is read and
written only through `/api/admin/system/*`, which require `system.control` (maintenance, refresh) or
`settings.notifications` (follow-up templates), and `manage_content` does not substitute for `system.control`.

**Who and where (request context)**: services do not receive the HTTP request, so actor, IP and request id live in an
`AsyncLocalStorage` request context (the pattern `langStorage` already uses), filled after authentication.
`AuditService.record` reads it and marks the request as audited, so the interceptor never adds a second, generic event
for the same request.

**Section saves**: `SectionService.updateSection(type, data)` (17 callers in `section.controller.ts`,
`admin-section.controller.ts`, `page-hero.controller.ts`, `careers.controller.ts`) gains a third argument
`ctx: { actor, req }` and runs its write in a transaction that the audit event (and, for covered types, the revision)
joins. It emits `estimator.update` for `estimator-config` (estimator pricing is saved here, not in
`estimator.service.ts`, which only reads it), `settings.update` for settings sections (`email-settings`,
`notification-settings`, `spam-settings`, `seo-global`, `website-info`), and `section.update` for every other type.
A caller may pass `ctx.auditAction` to replace the default (the system service passes `system.maintenance_on|off`;
follow-up templates use `settings.update`): exactly one event per save.

**Rationale**: The interceptor guarantees no admin write route is forgotten (the reason the revalidation interceptor
exists); explicit calls give the business-meaningful action names and diffs the Audit Log screen needs.

**Alternatives**: Interceptor only (no before/after, generic action names); Prisma middleware/extension on every
model (sees rows, not intent; cannot tell "publish" from "update"); keep using `MonitoringEvent` type `audit` (shares
retention and pruning with analytics, no actor/target columns, rollups would delete it).

## R2. Existing audit records

**Decision**: The Audit Log API reads `AuditEvent` plus `LoginAttempt` (mapped to `auth.sign_in.success|failure`)
through one query layer (union in the service, sorted by time, paginated by cursor). Existing `MonitoringEvent` rows
with `type = 'audit'` (only `cv.download`) are copied once into `AuditEvent` by a migration script and new CV events
are written to `AuditEvent` only. `ErasureLog` stays (the privacy flow reads it) and each erasure also writes an
`AuditEvent` (`privacy.erase`) carrying the `ErasureLog` id; old `ErasureLog` rows are copied once. The copy is idempotent on two keys: `meta.sourceId` (rows it copied) and
`meta.erasureLogId` (erasures already written live by B1), so running it after B1 is deployed never duplicates.

**When it runs**: as a step of the B1 deployment, right after the migration. No pruning of raw `MonitoringEvent` rows
was found in `apps/api/src` on 2026-12-10; the implementer confirms no deploy-side job deletes them before B1 ships.

**Rationale**: FR-004 (no loss of history) without moving the lockout's data source.

## R3. Personal data in audit events

**Decision**: `AuditEvent` stores actor id plus actor display name (snapshot, so deleted users stay readable), target
type, target id, target label, and a `changes` JSON of changed fields only. A per-target-type redaction list removes
personal fields of leads, applicants and data subjects before writing (`email`, `mobile`, `fullName`, `message`,
`notes[].text`, CV keys); admin users' own names are not removed (the `user` group allows `fullName`), since they are
the accountable actors. For leads and
applications the target label is the record's short id, not the person's name; PDPL events store the hashed email
(same hash as `ErasureLog.emailHash`). Passwords, tokens, OTPs and secrets are never in `changes` (allow-list per
target type, not a deny-list).

**Rationale**: FR-007; and erasure never has to rewrite the audit trail (spec edge case).

## R4. Retention (5 years, decided 2026-12-10)

**Decision**: Daily `@Cron` job (the pattern in `privacy.service.ts:122`) deletes `AuditEvent` rows older than 5 years
in batches; `LoginAttempt` gets the same 5-year cut. The pruning job is the only code path allowed to delete audit rows;
it records one `audit.prune` event with the count.

**Append-only enforcement**: no update/delete endpoints; a repository wrapper exposes `create` and reads only; a unit
test fails if any code outside the prune job calls `auditEvent.update*|delete*`. Database-level grants are a deploy
option documented in quickstart, not required.

## R5. Ordering (Story 2): API already exists

**Finding**: `PUT /api/admin/{services,sectors,offices,testimonials,client-logos,credentials,faqs}/reorder` exist with
`{ items: { id, order }[] }`, and `apps/admin/src/lib/reference-api.ts` already has client functions for most. Only the
admin UI is missing. Revalidation already happens through the write interceptor (`admin-write-tags.ts` maps
`/faqs/reorder` → `page:contact`).

**Decision**: Generalise `jobs-reorder-dialog.tsx` into a `ReorderDialog` in `apps/admin/src/components/cms/` built on
`SortableList`, and add a "Reorder" action to each collection screen (ResourceManager-based and the Services/Sectors
tables). FAQs are scoped (`FaqScope`): reorder within the chosen scope. For FR-012 the reorder request gains an
optional `expected: string[]` (the ids in the order the dialog loaded); the service compares it with the current
order and answers 409 with the current list when they differ.

## R6. Preview of unsaved section changes (Story 3)

**Finding**: Previews today sign a token `{ kind, key, exp }` (`apps/api/src/preview/preview.service.ts`), the web
`/api/preview` route turns on draft mode and stores the token; the API returns drafts when a valid token is sent.
That shows *saved but unpublished* items; sections have no draft state.

**Decision**: `POST /api/admin/preview-drafts` stores the unsaved section data (validated with the section's own
schema, so preview shows the same errors as save) in a `PreviewDraft` row with a 30-minute expiry and returns a preview
URL whose token carries `draftId`. When the API serves `/api/pages/:key`, `/api/pages/legal/:key` or `/api/site/*`
with a valid token whose `draftId` matches that section type, it substitutes the draft data. Expired drafts are deleted
by a cron. Visitors are unaffected (no token).

**Who can see a preview (decided 2026-12-10)**: the same rule as the existing previews: only admins with edit
permission can create one, and an unexpired link (30 minutes) works for whoever holds it. Requiring the admin session
on the public site is not practical (different origin, no shared session). The web app already sends `noindex` and
`private, no-store` for preview requests. This change also touches `apps/web/src/lib/preview.ts` (accepts `draftId`
in the token): the second `apps/web` change of the feature, called out in the B3 PR.

**Alternatives**: Render the preview in the admin (duplicates the public site and breaks "real page" parity); save a
draft column on `Section` (a second editor's unsaved work would leak into the first editor's preview).

## R7. System controls (Story 4)

**Decision**:
- **Refresh public site**: every web fetch to the API already carries cache tags; add one shared root tag `site` to
  the web API client's default tags, and `POST /api/admin/system/refresh` enqueues `['site']` through the existing
  outbox (`enqueueRevalidate`), then waits up to 10 s for the outbox row to be delivered to report success/failure.
- **Maintenance mode**: new section type `system-settings` holding `{ maintenance: { enabled, messageAr, messageEn,
  endsAt } }`. Public `GET /api/site/maintenance` returns `{ enabled, message, endsAt }` with `enabled` false once
  `endsAt` has passed. `apps/web/proxy.ts` reads it the way it reads the redirect map (`next: { revalidate: 30, tags:
  ['maintenance'] }`), revalidated on change, so it takes effect within one minute. `MAINTENANCE_MODE=true` still
  forces it on. Maintenance is bypassed only when the httpOnly `cpa_preview_token` cookie holds a token that
  verifies with `PREVIEW_SECRET` and has not expired (the plain `cpa_preview=1` flag cookie can be set by anyone and
  is never trusted for this); `/api/health` and files are never blocked.
  With the preview token change (R6) these are the only `apps/web` changes (owned by the API/admin run, called out
  in each PR).

## R8. Leads and applications (Stories 6 and 7)

**Finding**: `Contact` (leads) and `JobApplication` both carry `status`, `assignedToId` and a `notes` JSON array.
There is no history of status/assignment changes.

**Decision**:
- New `LeadActivity` table (`leadId`, `type`: status|assignment|note|follow_up, `from`, `to`, `actorId`, `at`). Written
  by `updateAdmin`, the notes endpoint, the bulk endpoint and the follow-up endpoint. Existing notes are shown in the
  timeline from the `notes` JSON (not migrated) so nothing is lost.
- `POST /api/admin/leads/bulk` `{ ids[], status?, assignedToId? }` and `POST /api/admin/applications/bulk`
  `{ ids[], status }` (status only, as in the contract and FR-029), at most
  200 ids, per-item result `{ id, ok, error? }` (partial success, spec edge case).
- WhatsApp/email: built client-side (`https://wa.me/<E.164>?text=` and `mailto:`), Saudi `05XXXXXXXX` →
  `9665XXXXXXXX`. Greeting templates live in `system-settings` (`followUp: { whatsappAr, whatsappEn, emailSubjectAr,
  … }`) with `{name}` and `{service}` placeholders. Pressing a button calls `POST /api/admin/leads/:id/follow-up`
  `{ channel }` to write the activity, then opens the link.
- **Inline CV**: `GET /api/admin/applications/:id/resume?disposition=inline` returns the same short-lived signed link
  with inline content disposition and records `cv.view` instead of `cv.download`. The admin shows PDFs in an
  `<iframe>` inside a dialog (browser viewer, no PDF library). Framing is decided by the CV response, not the admin:
  the admin sends no `frame-src`, but the API sets `X-Frame-Options: DENY` and `frame-ancestors 'none'` on every
  response (`apps/api/src/common/security-headers.middleware.ts`), which blocks CVs served by the local-storage driver.
  For the inline CV response only, send `frame-ancestors <ADMIN_URL>` instead (no `X-Frame-Options`); S3 links come
  from another origin without those headers. Tested with both storage drivers.
  Non-PDF files (`resumeName` extension) offer the download only.

## R9. Media library (Story 8)

**Finding**: There is no upload table: `resource.service.ts` stores files (S3 or local) and returns a URL; image fields
embed `{ url, width, height, alt: { ar, en } }` (`ImageFieldSchema`) in rows and section JSON. CVs are stored with
`visibility: 'private'`.

**Decision**:
- `MediaAsset` table written by every public image upload (`uploadImage` with public visibility); private uploads are
  never indexed (FR-034).
- **Backfill**: a one-off script walks every image column and section JSON, collects image URLs, and creates assets
  (dimensions from the field; size from storage HEAD).
- **Usages** (decided while building B7, replaces a stored usage index): `media-scanner.ts` reads every content table
  each time the library is read, finding image objects, plain address fields and pictures in rich text. A stored index
  would need a hook on every write path plus a nightly rebuild, and a missed one would let an image in use be deleted.
  At this site's size the scan is fast. A unit test fails when a new table is added without saying whether it is content.
  For B8: a restored revision may name an image deleted since, so restore must check that its images still exist.
- **Delete**: refused while the content uses the image; deletes the stored file and the row; audited.

**Alternative rejected**: making image fields reference asset ids instead of embedding URLs (changes every content
schema, the public API and the web mappers; violates "no public site change" in spirit and costs far more).

## R10. Revisions (Story 9)

**Decision**: `ContentRevision` (`entityType`: `section`, `entityKey`: section type such as `legal-privacy` or
`estimator-config`, `data` JSON snapshot, `actorId`, `createdAt`, `restoredFromId?`). Written in the
same transaction as every `updateSection` for the covered types. Keep the newest 50 per key (prune on write).
Compare: the admin diffs two snapshots per field and per language; rich text is compared as plain text by words using
`diff` (jsdiff, MIT, ~20 kB: no word-diff exists in the stack and writing a correct one is not worth it). Restore
re-validates the snapshot against the current section schema; if it fails, restore is refused with the validation
errors (spec edge case). Restore = normal section save + `restoredFromId`, so it revalidates and is audited.
Restore is also refused when the version uses a picture that has since been deleted from the media library. A
description change made in the media library edits the page without adding a version.

## R11. Arabic admin interface (Story 10)

**Finding**: ~240 admin `.tsx` files with English literals; no i18n library; `direction-provider.tsx` already switches
RTL. The API already localises messages by `Accept-Language` (`common/i18n.helper.ts`).

**Timing (fix D1, 2026-12-10)**: the dictionaries, `useT`, `Intl` formatting and the lint rule are built in Phase 2,
before any new screen, so every screen added by this feature is bilingual from the start (constitution III); Story 10
then translates the screens that already exist.

**Existing users (decided 2026-12-10)**: users who exist when the column is added get `en`; new users default to `ar`.

**Decision**: In-house typed dictionaries, no new dependency, in two forms. Screens built by this feature use named
entries (`apps/admin/src/i18n/{en,ar}.ts`, `useT()`, `t('audit.title')`, `Intl.PluralRules` for counts). The screens
that already existed use `tr('English sentence', vars)`: the English sentence is the key and
`apps/admin/src/i18n/phrases.ts` holds its Arabic (changed 2026-12-13: naming about 1,200 keys by hand added nothing, and
the sentence keeps the code readable). Both fail the type-check when the Arabic is missing. Dates and numbers go through
`Intl` (`i18n/format.ts`).

**Preference**: `User.adminLanguage` (`ar` for new users, `en` for existing ones), remembered in the `admin_lang`
cookie so it is known before the first screen draws; switching, or finding a different value on the profile, loads the
page again. Direction follows language (the manual RTL switch is removed). `Accept-Language` goes with every API call.

**Messages from elsewhere**: shared Zod messages, API messages and stored English values are translated where they are
shown (`trAny`); Zod's own messages use its Arabic locale. A test fails when a shared validation message has no Arabic.

**Enforcement**: an ESLint `no-restricted-syntax` rule on all of `apps/admin/src` (except the vendored
`components/ui`) rejects text written straight into JSX, and `e2e/specs/22-admin-arabic.spec.ts` walks every screen in
Arabic looking for English.

**Alternatives**: `react-i18next` (mature, but adds two dependencies and runtime loading for a fixed two-language
admin; typed keys need extra tooling).

## R12. Permissions

**Decision**: Add `AuditView = 'admin_portal.audit.view'`, `AuditExport = 'admin_portal.audit.export'`,
`SystemControl = 'admin_portal.system.control'`, `MediaManage = 'admin_portal.media.manage'` to `PermissionEnum` and
the permission groups. Reorder, preview, revisions, bulk actions and follow-up reuse the existing update permissions
of their area; the media picker needs only the permission of the field being edited.
