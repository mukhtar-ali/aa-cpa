# Tasks: Admin Operations and Compliance Upgrades

**Input**: `specs/005-admin-operations/` — plan.md, spec.md, research.md (R1–R12), data-model.md,
contracts/api-additions.md, quickstart.md (Q1–Q10)

**Tests**: REQUIRED (constitution VI): API unit tests for services, API e2e for every new or changed endpoint
(validation, auth, RBAC), admin component tests with axe, Playwright journeys in `e2e/specs/NN-*.spec.ts`. API e2e
erases `DATABASE_URL_TEST`: the implementer asks before each run.

**Story labels** follow the spec's story numbers: US1 audit, US2 ordering, US3 preview, US4 system controls,
US6 leads, US7 applications, US8 media, US9 revisions, US10 Arabic admin. US5 (two-factor) is deferred: no tasks.

**Batches** (one PR each, plan.md): B1 = Phases 1–3, B2 = Phase 4, B3 = Phase 5, B4 = Phase 6, B5 = Phase 7,
B6 = Phase 8, B7 = Phase 9, B8 = Phase 10, B9 = Phase 11, then Phase 12. Pre-launch line: B1 + B2.

**Conventions for every task**: Zod schemas in `packages/shared/src/validations/` exported from the package index;
paths in `packages/shared/src/utils/endpoint.ts`; admin routes use `AuthGuard` + `PermissionsGuard` with the
permission in contracts/api-additions.md; new admin screens use `PageShell`, shadcn/ui and logical (`ms-*`, `pe-*`,
`start-*`) utilities only. **Every user-visible string in a new or changed admin screen comes from the dictionaries
built in T013–T015 (Arabic and English both filled), and dates/numbers use `apps/admin/src/i18n/format.ts`**
(constitution III); new folders are added to the no-literals lint rule (T016) as they are created.

## Format: `[ID] [P?] [Story] Description`

---

## Phase 1: Setup

- [ ] T001 Work directly on `staging` (owner decision 2026-12-10: no feature branch or worktree); confirm `pnpm install`, `pnpm --filter api test`, `pnpm --filter admin test` pass before any change
- [ ] T002 Add permissions `AuditView = 'admin_portal.audit.view'`, `AuditExport = 'admin_portal.audit.export'`, `SystemControl = 'admin_portal.system.control'`, `MediaManage = 'admin_portal.media.manage'` to `packages/shared/src/enums/premissions.enum.ts` and to the permission groups list in the same file (new groups "Audit" and "System", media under content), with display names
- [ ] T003 [P] Add every new path from contracts/api-additions.md to `packages/shared/src/utils/endpoint.ts` (`adminAudit`, `adminSystem`, `adminPreviewDrafts`, `adminLeads.bulk/activity/followUp`, `adminApplications.bulk`, `adminMedia`, `adminRevisions`, `site.maintenance`, `auth.updateLanguage` = `/api/auth/update-language`)

---

## Phase 2: Foundational (blocks every story)

### Audit infrastructure

- [ ] T004 Add `AuditEvent` model with the fields and four indexes in data-model.md, and enum `AuditActorKind { user system anonymous }`, to `apps/api/prisma/schema.prisma`; create migration `apps/api/prisma/migrations/<timestamp>_audit_events/`
- [ ] T005 [P] Create `packages/shared/src/validations/audit.schema.ts`: `AuditActionEnum` (exactly the closed list in contracts/api-additions.md), `AuditEventSchema`, `AuditQuerySchema` (limit ≤ 100, `from`/`to` ISO dates, `cursor` opaque string), `AuditPageSchema`; export from the shared index
- [ ] T006 Create `apps/api/src/audit/audit-redaction.ts`: per `targetType` allow-list of fields that may appear in `changes` (research R3). Keys: `lead` and `application` (`status`, `assignedToId` only); `user` (`isActive`, `permissions`, `fullName`); `estimator` (every pricing field of the `estimator-config` section); `content` (titles, slugs, `isPublished`, `order`, non-personal text fields); `section` (all keys of non-settings sections); `settings` (all keys except SMTP credentials and any key named like `*pass*`, `*secret*`, `*token*`, `*key*`); never `email`, `mobile`, `message`, notes text, CV keys. Map every `targetType` in data-model.md to its group (the "redaction group" row there) and export `diffAllowed(targetType, before, after)` returning `{ field: { from, to } }`; an unmapped `targetType` throws in tests
- [ ] T007 [P] Unit tests for redaction in `apps/api/src/audit/audit-redaction.spec.ts`: disallowed fields never appear, unchanged fields omitted, nested JSON compared by value, settings secrets never appear
- [ ] T008 Create `apps/api/src/audit/request-context.ts`: an `AsyncLocalStorage` (same pattern as `langStorage` in `apps/api/src/common/i18n.helper.ts`) holding `{ actorId, actorName, ipAddress, requestId, audited: boolean }`, filled by a middleware registered in `apps/api/src/main.ts`/`app.module.ts` after authentication sets `req.user` (use an interceptor if the user is only known there); services never need the request object
- [ ] T009 Create `apps/api/src/audit/audit.service.ts` with `record(event, tx?)` (uses the passed Prisma transaction client when given so the caller's change and the event commit together; fills actor, IP and `requestId` from the request context when the event does not give them, `anonymous`/`system` when there is none; snapshots `actorName`; sets `audited = true` in the context; throws on failure), and read methods; no update/delete methods. Create `apps/api/src/audit/audit.module.ts` (global) and register it in `apps/api/src/app.module.ts`
- [ ] T010 Create `apps/api/src/audit/audit-on-write.interceptor.ts` modelled on `apps/api/src/outbox/revalidate-on-write.interceptor.ts`: for every successful POST/PUT/PATCH/DELETE by a signed-in user on an admin route (the same routes the revalidate interceptor treats as admin writes), write `admin.write` with method, route pattern and target id, unless the request context says `audited`; a failure here is logged, not thrown (the change is already committed). Register globally next to the revalidate interceptor
- [ ] T011 [P] Unit tests in `apps/api/src/audit/audit.service.spec.ts`, `request-context.spec.ts` and `audit-on-write.interceptor.spec.ts`: event written inside the given transaction; actor and IP taken from the context; failure propagates from `record`; interceptor skips public routes, GETs, and requests already audited; one request that calls `record` produces exactly one event (no extra `admin.write`)
- [ ] T012 Append-only guard test `apps/api/src/audit/audit-append-only.spec.ts`: scans `apps/api/src/**/*.ts` (excluding specs and `audit-prune.cron.ts`) and fails if any file calls `auditEvent.update`, `updateMany`, `delete`, `deleteMany` or `upsert`

### Admin i18n foundation (moved here from Story 10: constitution III)

- [ ] T013 Create `apps/admin/src/i18n/en.ts` and `apps/admin/src/i18n/ar.ts` (`ar` typed `satisfies DeepStringRecord<typeof en>` so a missing Arabic key fails type-check), starting with the keys the new screens of this feature need
- [ ] T014 Create `apps/admin/src/i18n/use-t.ts` (`t(key, vars)` with `{var}` interpolation and `Intl.PluralRules`) and `apps/admin/src/i18n/format.ts` (dates, numbers, currency via `Intl`); the active language comes from a small `LanguageContext` in `apps/admin/src/i18n/language-context.tsx` that, until Story 10 adds the saved preference, follows the current direction setting (`rtl` → `ar`, else `en`)
- [ ] T015 [P] Unit tests `apps/admin/src/i18n/__tests__/use-t.spec.tsx` and `format.spec.ts`: interpolation, plurals in both languages, Arabic date/number formatting, language follows the direction setting
- [ ] T016 Add ESLint rule `react/jsx-no-literals` (allow punctuation and symbols) to the admin ESLint config through an `overrides` list of folders; start it with the folders this feature creates (`apps/admin/src/features/audit/**`, `apps/admin/src/features/media/**`, `apps/admin/src/features/settings/system/**`, `apps/admin/src/i18n/**`) and the new components (`ReorderDialog`, `MediaPicker`, `RevisionHistory`); later tasks add folders as they translate them

### Section saves carry an actor and a transaction (fix U1)

- [ ] T017 Change `SectionService.updateSection(type, data)` in `apps/api/src/section/section.service.ts` to `updateSection(type, data, ctx?: { auditAction?, restoredFromId? })` (actor and IP come from the request context, T008) and run the save inside `prisma.$transaction`, exposing the transaction client to hooks (audit now, revisions in Story 9); update all callers: `section.controller.ts` (14 calls), `admin-section.controller.ts`, `page-hero.controller.ts`, `careers.controller.ts`; update `section.service.spec.ts` and the controller specs

**Checkpoint**: audit infrastructure, i18n foundation and section-save context ready.

---

## Phase 3: User Story 1 — Audit trail and Audit Log screen (P1) 🎯 MVP

**Goal**: Every action in FR-001 is recorded with a readable label and before/after values, and partners can find it.
**Independent test**: quickstart Q1.

### Tests for US1

- [ ] T018 [P] [US1] API e2e `apps/api/test/admin-audit.e2e-spec.ts`: list/filter/detail/export with `audit.view`/`audit.export`; 403 without; no PUT/PATCH/DELETE route (404/405); cursor pagination stable; export writes `audit.export`
- [ ] T019 [P] [US1] API e2e additions proving events are written, one assertion block per action, in the existing files: `admin-applications.e2e-spec.ts` (`cv.download`), `admin-privacy.e2e-spec.ts` (`privacy.export`, `privacy.erase` with `emailHash`, no plain email anywhere in the event), `estimator.e2e-spec.ts` (`estimator.update` with from/to, and no `section.update` for the same save), `admin-permissions.e2e-spec.ts` (`user.permissions`), plus a new `apps/api/test/admin-content-audit.e2e-spec.ts` covering `content.create`, `content.update` (label and changed fields present), `content.delete`, `content.publish`, `content.unpublish` for a service, a sector, an article, a job and an office; `section.update` for a page section; `settings.update` for `spam-settings` (no secrets in `changes`); `redirect.create/delete`
- [ ] T020 [P] [US1] Fail-closed e2e `apps/api/test/admin-audit-fail-closed.e2e-spec.ts`: with `AuditService.record` overridden to throw, each sensitive action fails and leaves no change: CV link (none issued), PDPL export (nothing returned), erasure (data still present), estimator pricing (not saved), publish (still unpublished), delete (row still present), permission change (unchanged), user deletion (user still present). The inline CV view and media deletion get the same check in their own batches (`T078`, `T087`)
- [ ] T021 [P] [US1] Volume test `apps/api/test/admin-audit-volume.e2e-spec.ts` (tagged slow and excluded from the default CI e2e run: recorded exception in plan.md Complexity Tracking; run by hand before the B1 PR and before each release, with the timings pasted into the PR; command documented in the file header): seed 1,000,000 `AuditEvent` rows, assert a filtered page (actor + date range, and action + target) returns in under 1 s and `EXPLAIN` uses the `(actorId, at)` and `(targetType, targetId, at)` indexes

### Implementation for US1

- [ ] T022 [P] [US1] Table-driven e2e `apps/api/test/admin-audit-coverage.e2e-spec.ts` (SC-002): one row per `AuditActionEnum` value except `admin.write`, `audit.prune` and the actions of later batches (added to this table by the batch that introduces them), each row performing the action through the API and asserting exactly one matching event with actor, label and (for changes) before/after; includes `user.create/update/deactivate/delete`, `redirect.update/import`, content events for authors, article categories, job departments, FAQs, testimonials, client logos and credentials, and `auth.sign_in.failure|success` found by `q` = the attempted email; fails if a new enum value has no row and is not listed as deferred
- [ ] T023 [US1] Replace the `monitoringEvent.create` audit write in `apps/api/src/careers/services/create-job-application.service.ts` (the `cv.download` block near line 255) with `auditService.record({ action: 'cv.download', targetType: 'application', targetId, targetLabel: <first 8 chars of id> })`, still before the signed link is issued
- [ ] T024 [US1] In `apps/api/src/privacy/privacy.service.ts` (target type `privacy`, `targetId` = the email hash, `targetLabel` = "Data subject " + first 8 hash characters): record `privacy.export` (meta `{ emailHash, counts }`) for exports and `privacy.erase` (meta `{ erasureLogId, emailHash }`) inside the erasure transaction
- [ ] T025 [US1] In `apps/api/src/section/section.service.ts` `updateSection` (after T017): inside the transaction record exactly one event per save: `estimator.update` for `estimator-config` with `diffAllowed('estimator', …)` (estimator pricing is saved here; `estimator.service.ts` only reads it); `settings.update` for `email-settings`, `notification-settings`, `spam-settings`, `seo-global`, `website-info`, `system-settings` with `diffAllowed('settings', …)`; `section.update` for every other type with `diffAllowed('section', …)`; when `ctx.auditAction` is given it replaces the default action (used by the system service), so every save writes exactly one event; `targetId` = section type
- [ ] T026 [P] [US1] Record `content.create` and `content.update` (label = Arabic title or name, `changes` = `diffAllowed('content', before, after)`) inside the same transaction in `apps/api/src/service/services/create-service.service.ts`, `update-service.service.ts`, the sector create/update services in `apps/api/src/sector/services/`, the news create/update services, `apps/api/src/careers/services/create-job.service.ts`, `update-job.service.ts`, the create/update methods of each `apps/api/src/reference/services/*.service.ts`, and the create/update paths of authors, article categories and job departments (`apps/api/src/news/` and `apps/api/src/careers/` modules); when an update changes `isPublished` (collections such as offices have no separate publish action), record `content.publish` or `content.unpublish`, plus `content.update` only if other fields changed too
- [ ] T027 [US1] Record `content.publish`/`content.unpublish` in `apps/api/src/service/services/publish-service.service.ts`, the sector publish path, `apps/api/src/careers/services/publish-job.service.ts` and the news publish path; `content.delete` in `delete-service.service.ts`, the sector delete, `delete-job.service.ts`, the news delete and each delete in `apps/api/src/reference/services/*.service.ts`, and the deletes of authors, article categories and job departments; each inside the same transaction as the change
- [ ] T028 [P] [US1] In `apps/api/src/users/users.service.ts`: `user.create`, `user.update`, `user.deactivate`, `user.delete`, and `user.permissions` with from/to permission lists
- [ ] T029 [P] [US1] In `apps/api/src/redirects/redirects.service.ts`: `redirect.create/update/delete` and `redirect.import` (meta `{ count }`)
- [ ] T030 [US1] Create `apps/api/src/audit/audit-query.service.ts`: one paginated query over `AuditEvent` plus `LoginAttempt` mapped to `auth.sign_in.success|failure` (research R2), merged by `(at, id)` with an opaque cursor; filters actor, action, targetType, targetId, `q` (label contains), from/to. `LoginAttempt` maps to: actor = the user (`actorKind: user`) when `userId` is set, else `anonymous`; `targetType: user`; `targetId: userId`; `targetLabel`: the attempted email (so `q` finds sign-ins by email address, US1 scenario 4); `ipAddress` as is; `meta: { failureReason }`; and CSV streaming for export with the same filters
- [ ] T031 [US1] Create `apps/api/src/audit/audit.controller.ts` with GET `/api/admin/audit`, GET `/api/admin/audit/:id`, GET `/api/admin/audit/export.csv` per contracts (permissions `audit.view` / `audit.export`; export records `audit.export`)
- [ ] T032 [US1] Create `apps/api/src/audit/audit-prune.cron.ts`: daily (`@Cron(CronExpression.EVERY_DAY_AT_4AM)`) delete `AuditEvent` and `LoginAttempt` rows older than 5 years in batches of 5,000; record one `audit.prune` with `{ count }`; unit test `audit-prune.cron.spec.ts`
- [ ] T033 [US1] Create `apps/api/src/scripts/migrate-audit-history.ts`: copy `MonitoringEvent` rows with `type = 'audit'` into `AuditEvent` (`cv.download`, actor from `properties.adminId`, `meta.sourceId` = monitoring row id) and every `ErasureLog` row as `privacy.erase` (`meta.erasureLogId`); idempotent: skip a monitoring row whose id is already a `meta.sourceId`, and skip an `ErasureLog` row whose id is already a `meta.erasureLogId` (whether copied or written live by T024); add `pnpm --filter api audit:migrate-history` in `apps/api/package.json`; unit test with an in-memory Prisma double covering a re-run and a live erasure
- [ ] T034 [US1] Before the B1 PR: confirm nothing deletes raw `MonitoringEvent` rows (none found in `apps/api/src` on 2026-12-10; check deploy scripts, cron and `deploy/vps/`); add "run `pnpm --filter api audit:migrate-history` right after the B1 migration" to the B1 PR description and to `docs/DEPLOY_VPS.md`
- [ ] T035 [P] [US1] Admin API client `apps/admin/src/lib/audit-api.ts` (list, detail, export URL) using the shared schemas
- [ ] T036 [US1] Admin Audit Log screen `apps/admin/src/features/audit/index.tsx` and route `apps/admin/src/routes/_authenticated/audit/index.tsx`: filter bar (actor select from users, action select grouped by area, item type, item id/label search, date range), TanStack table (time, actor, action, item, summary), infinite "load more" by cursor, detail sheet showing `changes` as a from/to table and `meta`; Export CSV button only with `audit.export`; all text from the dictionaries, dates via `format.ts`
- [ ] T037 [US1] Add "Audit Log" to `apps/admin/src/components/layout/data/sidebar-data.ts` gated by `audit.view` (the existing `filter-nav-by-permissions.ts` hides it); label from the dictionaries
- [ ] T038 [P] [US1] Admin tests `apps/admin/src/features/audit/__tests__/audit-log.spec.tsx`: filters build the right query, detail shows from/to, export hidden without permission, renders in Arabic and English, axe clean in LTR and RTL
- [ ] T039 [US1] Playwright `e2e/specs/15-admin-audit-log.spec.ts` covering quickstart Q1 (as users A and B)

**Checkpoint**: US1 complete (Q1 passes) — B1 PR.

---

## Phase 4: User Story 2 — Put every collection in order (P1)

**Goal**: Reorder Services, Sectors, FAQs, Offices, Client Logos, Credentials, Testimonials. **Independent test**: Q2.

- [ ] T040 [P] [US2] Create `packages/shared/src/validations/reorder.schema.ts` (`ReorderRequestSchema` with optional `expected`, `ReorderConflictSchema`) and export it
- [ ] T041 [US2] Use `ReorderRequestSchema` in all seven reorder endpoints (`apps/api/src/service/admin-service.controller.ts`, `apps/api/src/sector/admin-sector.controller.ts`, `apps/api/src/reference/admin-reference.controller.ts` ×5) replacing the untyped `body: { items }`; in each reorder service (`reorder-services.service.ts`, `reorder-sectors.service.ts`, `reference/services/*.service.ts` `reorder`) compare `expected` with the current ids (published and unpublished) ordered by `order` (for FAQs, within the scope of the given items) and throw `ConflictException({ currentIds })` on mismatch; record `content.reorder` with `meta { count }` in the same transaction
- [ ] T042 [P] [US2] API e2e `apps/api/test/admin-reorder.e2e-spec.ts`: each of the seven endpoints saves the order, 409 with `currentIds` on stale `expected`, 400 on invalid body, 403 without the collection's update permission, unpublished items keep their place, audit event written, and a revalidation outbox row is created with the collection's tags (FR-010)
- [ ] T043 [US2] Generalise `apps/admin/src/features/careers/components/jobs-reorder-dialog.tsx` into `apps/admin/src/components/cms/ReorderDialog.tsx` (props: `title`, `queryKey`, `load()`, `save(items, expected)`, `renderLabel(item)`); it loads published and unpublished items (unpublished marked with a "Draft" badge) so they keep their place; on 409 shows "The order changed while you were editing" and reloads the current order; make the jobs dialog a thin wrapper over it
- [ ] T044 [US2] Add an optional `reorder` prop to `apps/admin/src/components/cms/form/ResourceManager.tsx` (`{ save: (items, expected) => Promise<void>; scopeOf?: (item) => string }`) that shows a "Reorder" button (only with the update permission) opening `ReorderDialog`; for scoped lists (FAQs) the dialog first asks for the scope
- [ ] T045 [US2] Add missing client functions `reorderAdminServices`, `reorderAdminSectors`, `reorderAdminFaqs` (with `expected`) in `apps/admin/src/lib/` next to the existing `reorderAdmin*` functions in `reference-api.ts`, and pass `expected` from the existing ones
- [ ] T046 [US2] Wire `reorder` in `apps/admin/src/features/services/index.tsx`, `apps/admin/src/features/sectors/index.tsx` and the five `ResourceManager`s in `apps/admin/src/features/site-content/index.tsx`
- [ ] T047 [P] [US2] Admin tests `apps/admin/src/components/cms/__tests__/reorder-dialog.spec.tsx`: drag/keyboard/buttons reorder, unpublished items listed with a badge, cancel discards, 409 reloads and shows the message, axe clean LTR/RTL
- [ ] T048 [US2] Playwright `e2e/specs/16-admin-reorder.spec.ts` covering Q2 including the public page check in both languages

**Checkpoint**: US2 complete — B2 PR. Pre-launch scope done.

---

## Phase 5: User Story 3 — Preview a page before saving (P2)

**Goal**: Preview unsaved edits of Home, About, Contact, Site Content and Legal pages. **Independent test**: Q3.

- [ ] T049 [US3] Add `PreviewDraft` model (data-model.md) to `apps/api/prisma/schema.prisma` with migration
- [ ] T050 [P] [US3] Extend `packages/shared/src/validations/preview.schema.ts` with `PreviewDraftRequestSchema` and `PreviewDraftResponseSchema`
- [ ] T051 [US3] Create `apps/api/src/preview/preview-drafts.service.ts`: `create(sectionType, data, userId)` validates `data` with the same schema `section-registry.ts` uses for that type (422 with the same error shape as saving), stores a draft expiring in 30 minutes, and returns a `PreviewService.issueToken({ kind: 'page', key, draftId }, 1800)` URL with the right public path per language. Section type → token `key` and API route the draft replaces: `page-home` and every `home-*` section → `home` (`/api/pages/home`); `page-about` and `about-*` → `about` (`/api/pages/about`); `page-contact`, `contact-*` → `contact` (`/api/pages/contact`); `page-services`, `service-shared` → `services`; `page-sectors` → `sectors`; `page-articles` → `articles`; `page-careers`, `careers-page` → `careers`; `legal-privacy|terms|accessibility` → `privacy|terms|accessibility` (`/api/pages/legal/:key`); `site-chrome`, `website-info` → `home` as landing page, and the draft is applied to `/api/site/*` reads for any page key (it is the shared header/footer). Keep this table in one exported constant and use it in both the API and the T054 read path; add `draftId?` to `PreviewTokenPayload` in `apps/api/src/preview/preview.service.ts`; hourly cron deletes expired drafts
- [ ] T052 [US3] Accept the optional `draftId` field in the token parsing of `apps/web/src/lib/preview.ts` (no other web behaviour change) and extend `apps/web/src/lib/preview.test.ts`; this is an `apps/web` change: call it out in the B3 PR
- [ ] T053 [US3] Add POST `/api/admin/preview-drafts` to `apps/api/src/preview/preview.controller.ts` (permission: the section's update permission via the section registry)
- [ ] T054 [US3] In the section read path (`apps/api/src/section/page-content.service.ts` / `section.service.ts`): when the request carries a valid preview token (as resolved today by `public-cache.interceptor.ts`) whose `draftId` matches a draft for the requested section type, use the draft data instead of the saved data; never for requests without a valid token
- [ ] T055 [P] [US3] API e2e `apps/api/test/preview-drafts.e2e-spec.ts`: one case per row of the section-type table in T051 (draft shown on that route only); 422 mirrors save validation; draft served only with the token; token older than 30 minutes → saved data; 403 without permission; visitors unaffected; preview responses carry `noindex` and `private, no-store`
- [ ] T056 [US3] Add a "Preview" button to `apps/admin/src/components/cms/form/SectionEditor.tsx` (language choice AR/EN) that posts the current unsaved form values and opens the URL in a new tab; shows validation errors like Save does; a note under the button says the link works for 30 minutes for anyone who has it. The button shows only for section types in T051's exported table (Home, About, Contact, Site Content, Legal pages); `SectionEditor` is also used for estimator, settings, news and careers screens, where it stays hidden (tested in T057)
- [ ] T057 [P] [US3] Admin test `apps/admin/src/components/cms/form/__tests__/section-editor-preview.spec.tsx` (button present for a previewable type, absent for `estimator-config` and `spam-settings`) and Playwright `e2e/specs/17-admin-section-preview.spec.ts` covering Q3

---

## Phase 6: User Story 4 — Refresh the public site and plan maintenance (P2)

**Goal**: Refresh button and maintenance toggle in Settings. **Independent test**: Q4.

- [ ] T058 [P] [US4] Create `packages/shared/src/validations/system.schema.ts` (`MaintenanceSettingsSchema`, `MaintenancePublicSchema`, `FollowUpTemplatesSchema`, `RefreshResultSchema`) and add `system-settings` to the section registry types and `SectionType` enum (`system_settings @map("system-settings")`) with migration. In `apps/api/src/section/admin-section.controller.ts` refuse `system-settings` (403) on both the generic GET and PUT `/api/admin/sections/:type`, before the `manage_content` shortcut in `assertPermissionForType`
- [ ] T059 [US4] Create `apps/api/src/system/{system.module,system.service,system.controller}.ts`: GET `/api/admin/system/settings`, PUT `/api/admin/system/maintenance` (records `system.maintenance_on|off`, enqueues revalidation of tag `maintenance`), POST `/api/admin/system/refresh` (enqueues `['site']` via `enqueueRevalidate` in `apps/api/src/outbox/revalidate.ts`, waits up to 10 s for the outbox row to be delivered, returns `RefreshResultSchema`, records `system.refresh`), public GET `/api/site/maintenance?lang=` (`enabled` false once `endsAt` passed) answered with `Cache-Control: no-store` (add it to the exclusions of `apps/api/src/preview/public-cache.interceptor.ts`). Settings are written through `updateSection('system-settings', data, { actor, req, auditAction })` so each save writes exactly one event; `system.control` is checked without the `manage_content` shortcut
- [ ] T060 [P] [US4] API e2e `apps/api/test/admin-system.e2e-spec.ts`: permissions (a user with `site_content.update` or `manage_content` but not `system.control` gets 403 on `/api/admin/system/maintenance` and on GET/PUT `/api/admin/sections/system-settings`), one audit event per save, `Cache-Control: no-store` on `/api/site/maintenance`, validation, `endsAt` expiry, refresh success and failure (web unreachable), audit events
- [ ] T061 [US4] In `apps/web/src/lib/api/` add the tag `site` to every API fetch's `next.tags` (single place in the fetch helper); unit test that a fetch carries `site`
- [ ] T062 [US4] In `apps/web/proxy.ts`: read maintenance from `/api/site/maintenance` with `next: { revalidate: 30, tags: ['maintenance'] }` following `apps/web/src/lib/redirects.ts`; on fetch failure treat as off; `MAINTENANCE_MODE=true` still forces on; bypass only when the httpOnly `cpa_preview_token` cookie verifies with `verifyPreviewToken` (`apps/web/src/lib/preview.ts`) and is unexpired, never on the `cpa_preview` flag cookie; files and `/api/health` never blocked; pass the CMS message to `maintenanceResponse` (falls back to the current text). Update `apps/web/proxy.test.ts` including: forged `cpa_preview=1` → maintenance page; expired or wrongly signed token → maintenance page; valid token → page
- [ ] T063 [US4] Admin screen `apps/admin/src/features/settings/system/index.tsx` and route `apps/admin/src/routes/_authenticated/settings/system.tsx`: maintenance switch with confirm dialog, Arabic and English message, optional end date-time; when the end time has passed the screen shows "Ended at <time>" with the switch off, and saving clears `endsAt`; "Refresh public site" button with result toast; add to the settings nav gated by `system.control`
- [ ] T064 [P] [US4] Admin test `apps/admin/src/features/settings/system/__tests__/system.spec.tsx` (confirm required, hidden without permission, axe LTR/RTL) and Playwright `e2e/specs/18-admin-system-controls.spec.ts` covering Q4 (including the forged-cookie check)

---

## Phase 7: User Story 6 — Work through leads faster (P2)

**Goal**: Bulk updates, activity timeline, WhatsApp/email follow-up. **Independent test**: Q5. Depends on Phase 6 (T058–T059).

- [ ] T065 [US6] Add `LeadActivity` model and enum `LeadActivityType { status assignment note follow_up }` (data-model.md) to `apps/api/prisma/schema.prisma` with migration
- [ ] T066 [P] [US6] Extend `packages/shared/src/validations/lead.schema.ts` with `LeadActivitySchema`, `LeadFollowUpSchema`; create `packages/shared/src/validations/bulk.schema.ts` (`BulkLeadUpdateSchema` ≤ 200 ids and at least one change, `BulkApplicationUpdateSchema`, `BulkResultSchema`)
- [ ] T067 [US6] Create `apps/api/src/leads/lead-activity.service.ts` (`log`, `listForLead` merging `LeadActivity` rows (each row snapshots `actorName`, so a deleted admin stays readable) with the legacy `notes` JSON as `note` entries, newest first, with actor names); call `log` and record `lead.update` (status/assignee from/to via `diffAllowed('lead', …)`) from `updateAdmin` and the notes endpoint in `apps/api/src/leads/leads.service.ts`
- [ ] T068 [US6] Add to `apps/api/src/leads/leads.controller.ts` + service: POST `/api/admin/leads/bulk` (per-item transaction with activity and one `lead.update` audit event per lead; partial results; one `lead.bulk_update` summary with `{ count, ids, status?, assignedToId? }`), GET `/api/admin/leads/:id/activity`, POST `/api/admin/leads/:id/follow-up` (activity `follow_up` with channel)
- [ ] T069 [US6] Add GET `/api/admin/system/follow-up-templates` (permission `leads.view` or `settings.notifications`) and PUT (permission `settings.notifications`; saved through `updateSection('system-settings', …, { auditAction: 'settings.update' })`, touching only the `followUp` part) to `apps/api/src/system/system.controller.ts`, with defaults seeded in Arabic and English (`{name}`, `{service}` placeholders); the admin leads screen loads templates from the GET
- [ ] T070 [P] [US6] API e2e additions in `apps/api/test/admin-leads.e2e-spec.ts`: bulk (partial failure when one id was deleted, 403 for view-only, > 200 ids → 400, one `lead.update` per lead), 200 leads updated in under 5 s, activity order and legacy notes, follow-up logged, templates saved; validation and permission cases for every new lead/template endpoint: `GET /api/admin/leads/:id/activity` (401 signed out, 403 without `leads.view`, 404 unknown id), `POST /api/admin/leads/:id/follow-up` (400 for a channel other than `whatsapp`/`email`, 401, 403 without `leads.update`, 404), `GET /api/admin/system/follow-up-templates` (401, 403 without `leads.view` and `settings.notifications`), `PUT /api/admin/system/follow-up-templates` (400 for missing language fields, 401, 403 without `settings.notifications`, one `settings.update` event)
- [ ] T071 [US6] Create `apps/admin/src/features/leads/lib/follow-up.ts`: `toE164Saudi(mobile)` (`05XXXXXXXX` → `9665XXXXXXXX`, `+966`/`00966` normalised, other countries kept if already international, otherwise null), `whatsappUrl(lead, template)`, `mailtoUrl(lead, templates)` filling placeholders in the lead's language; unit tests `follow-up.spec.ts`
- [ ] T072 [US6] In `apps/admin/src/features/leads/index.tsx` and `components/lead-row.tsx`: row selection, bulk bar (status, assignee, confirm with count, result summary naming failures) shown only with `leads.update`; WhatsApp button (only when `toE164Saudi` returns a number) and Email button that call the follow-up endpoint then open the link; activity timeline panel in the lead detail
- [ ] T073 [US6] Follow-up templates form in `apps/admin/src/features/settings/notifications/` (Arabic and English fields, placeholder help)
- [ ] T074 [P] [US6] Admin tests `apps/admin/src/features/leads/__tests__/leads-bulk.spec.tsx` (selection, permission hiding, partial failure message, axe) and Playwright additions in `e2e/specs/13-admin-leads-privacy.spec.ts` covering Q5

---

## Phase 8: User Story 7 — Review applications faster (P2)

**Goal**: Inline PDF CV view and bulk status. **Independent test**: Q6.

- [ ] T075 [US7] In `apps/api/src/careers/services/create-job-application.service.ts` resume-link method and `careers.controller.ts`: accept `?disposition=inline`; for inline require a `.pdf` `resumeName` (else 415), issue the signed link with inline content disposition and `application/pdf` (extend `ResourceService.signedReadUrl` in `apps/api/src/resource/resource.service.ts` with optional `{ disposition, contentType }` for S3 and local storage), record `cv.view`; default stays `cv.download`
- [ ] T076 [US7] Make the inline CV file response frameable by the admin only: for local storage, the file response served by `apps/api/src/resource/local-files.controller.ts` for an inline signed link replaces `X-Frame-Options: DENY` and `frame-ancestors 'none'` (set by `apps/api/src/common/security-headers.middleware.ts`) with `Content-Security-Policy: frame-ancestors <ADMIN_URL>` and no `X-Frame-Options`; every other response keeps today's headers. For S3, confirm the signed URL response carries no framing restriction. Add unit tests in `apps/api/src/common/security-headers.middleware.spec.ts` / `local-files.controller.spec.ts`
- [ ] T077 [US7] Add POST `/api/admin/applications/bulk` to `apps/api/src/careers/careers.controller.ts` using `BulkApplicationUpdateSchema`, reusing `update-job-application-status.service.ts` per item (each writes one `application.update` audit event with status from/to), partial results, plus one `application.bulk_update` summary with `{ count, ids }`; also record `application.update` in the single-item PATCH path
- [ ] T078 [P] [US7] API e2e additions in `apps/api/test/admin-applications.e2e-spec.ts`: inline PDF link + `cv.view`; Word file inline → 415; inline local-storage response has `frame-ancestors <ADMIN_URL>` and no `X-Frame-Options`, download response unchanged; bulk partial results; one `application.update` per application; the single-item PATCH writes `application.update`; with `AuditService.record` overridden to throw, the inline view issues no link (fail-closed); 403 without `applications.update`
- [ ] T079 [US7] In the admin careers applications UI (`apps/admin/src/features/careers/components/applications-list.tsx` and the application detail): "View CV" opens a dialog with an `<iframe>` of the inline link for PDFs (title attribute set for accessibility), "Download" otherwise; row selection and a bulk bar (Shortlist, Reject, any status) shown with `applications.update`
- [ ] T080 [P] [US7] Admin test `apps/admin/src/features/careers/__tests__/applications-bulk-cv.spec.tsx` and Playwright additions in `e2e/specs/05-admin-news-careers.spec.ts` covering Q6 with the local-storage driver (S3 checked manually per quickstart)

---

## Phase 9: User Story 8 — Media library (P3)

**Goal**: Browse/reuse images, central alt text, remove unused. **Independent test**: Q7.

- [ ] T081 [US8] Add `MediaAsset` and `MediaUsage` models (data-model.md) to `apps/api/prisma/schema.prisma` with migration
- [ ] T082 [P] [US8] Create `packages/shared/src/validations/media.schema.ts` (`MediaAssetSchema` with usages, `MediaQuerySchema`, `MediaAltUpdateSchema`, `MediaAltUpdateResultSchema`)
- [ ] T083 [US8] In `apps/api/src/resource/resource.service.ts` `uploadImage`: after a public upload, create a `MediaAsset` (never for `visibility: 'private'`); unit test that private uploads create nothing
- [ ] T084 [US8] Create `apps/api/src/media/media-usage-indexer.ts`: `scanValue(json)` finds every image field (objects matching `ImageFieldSchema`/`ImageRefSchema` shape) with its JSON path and alt; `reindexEntity(entityType, entityId, data)` replaces that entity's `MediaUsage` rows and sets `altOverridden`; `rebuildAll()` walks every model with images and every `Section`; nightly cron; called after admin writes from a small hook next to the revalidate interceptor, and on admin deletes it removes that entity's usages at once (so a deleted page frees its images immediately); unit tests `media-usage-indexer.spec.ts`
- [ ] T085 [US8] Create `apps/api/src/media/{media.module,media.service,media.controller}.ts`: GET list (search by file name/alt, `unused` filter, cursor), GET detail with usages, PATCH alt (updates every usage with `altOverridden = false` in the entity's stored JSON/columns in one transaction, returns `{ updated, keptOverride }`, records `media.alt_update`, revalidates affected entities), DELETE (409 with usages when used; deletes the stored file via `deleteStoredFile`; records `media.delete`)
- [ ] T086 [US8] Create `apps/api/src/scripts/backfill-media.ts` (+ `pnpm --filter api media:backfill`): creates assets for every public image URL found by `rebuildAll()`'s scan, size from storage HEAD, idempotent; skips private/CV keys; add the run step to the B7 PR and `docs/DEPLOY_VPS.md`
- [ ] T087 [P] [US8] API e2e `apps/api/test/admin-media.e2e-spec.ts`: upload creates asset; CV upload does not; list/search/unused; alt propagation respects overrides; delete refused while used; usages cleared when the using entity is deleted; with `AuditService.record` overridden to throw, deletion is refused and the file stays (fail-closed); permissions
- [ ] T088 [US8] Admin library screen `apps/admin/src/features/media/index.tsx` + route `apps/admin/src/routes/_authenticated/media/index.tsx` (grid, search, unused filter, detail with usages and alt editing, delete with confirm) and sidebar entry gated by `media.manage`
- [ ] T089 [US8] Add "Choose from library" to `apps/admin/src/components/cms/form/ImageInput.tsx` (and `apps/admin/src/components/cms/ImageField.tsx` if still used): `MediaPicker` dialog `apps/admin/src/components/cms/MediaPicker.tsx` with search; picking fills url, width, height and both alts
- [ ] T090 [P] [US8] Admin tests `apps/admin/src/components/cms/__tests__/media-picker.spec.tsx`, `apps/admin/src/features/media/__tests__/media-library.spec.tsx` (axe LTR/RTL) and Playwright `e2e/specs/19-admin-media-library.spec.ts` covering Q7

---

## Phase 10: User Story 9 — Revision history and rollback (P3)

**Goal**: History, compare and restore for Legal pages and estimator pricing. **Independent test**: Q8.

- [ ] T091 [US9] Add `ContentRevision` model (data-model.md) with migration
- [ ] T092 [P] [US9] Create `packages/shared/src/validations/revision.schema.ts`
- [ ] T093 [US9] Create `apps/api/src/revisions/{revisions.module,revisions.service,revisions.controller}.ts`: `snapshot(entityKey, data, actorId, tx)` called inside the `updateSection` transaction (T017) for `legal-privacy`, `legal-terms`, `legal-accessibility`, `estimator-config`, pruning to the newest 50; GET list and detail; POST restore (re-validate with the current section schema → 422 with errors; otherwise save through `updateSection(key, data, { auditAction: 'revision.restore', restoredFromId })`: exactly one event, `revision.restore` with the diff, and the new revision carries `restoredFromId`; revalidates)
- [ ] T094 [P] [US9] API e2e `apps/api/test/admin-revisions.e2e-spec.ts`: snapshot per save, prune at 50, restore creates a new revision and audit event, invalid snapshot → 422, permissions follow the section's update permission
- [ ] T095 [US9] Add dependency `diff` (jsdiff) to `apps/admin/package.json` (reason in the PR: word diff, research R10) in its own commit
- [ ] T096 [US9] Create `apps/admin/src/components/cms/RevisionHistory.tsx`: list (who/when, "restored from"), pick two to compare, per-field per-language diff (rich text compared as plain text by words, additions and removals marked with text and colour, not colour alone), restore with confirm; add a "History" button to `SectionEditor.tsx` for the four covered types and to `apps/admin/src/features/estimator/index.tsx`
- [ ] T097 [P] [US9] Admin test `apps/admin/src/components/cms/__tests__/revision-history.spec.tsx` (diff marks, restore confirm, axe) and Playwright `e2e/specs/20-admin-revisions.spec.ts` covering Q8

---

## Phase 11: User Story 10 — Arabic admin interface (P3)

**Goal**: Whole admin in Arabic or English per user. **Independent test**: Q9. The dictionaries and lint rule exist
(Phase 2); this phase adds the saved preference and translates the screens that existed before this feature.

- [ ] T098 [US10] Add `adminLanguage Language @default(ar)` to `User` in `apps/api/prisma/schema.prisma`; the migration adds the column and then sets `en` for every existing user (new users default to `ar`, decided 2026-12-10); return it from `GET /api/auth/me`; add `UpdateLanguageSchema` to `packages/shared/src/validations/user.schema.ts` and a new `POST /api/auth/update-language` in `apps/api/src/auth/auth.controller.ts` next to `update-full-name` (signed in, changes the caller's own language only)
- [ ] T099 [P] [US10] API e2e `apps/api/test/auth-language.e2e-spec.ts`: `POST /api/auth/update-language` requires sign-in (401), rejects values other than `ar`/`en` (400), changes only the caller's own row, and `GET /api/auth/me` returns it; after the migration an existing user reads `en` and a newly created user `ar`
- [ ] T100 [US10] Make admin emails (password reset, notifications) use the recipient's language in `apps/api/src/email/email.service.ts` and their callers (`apps/api/src/leads/leads.service.ts`, careers notifications): the `adminLanguage` of the admin user whose email matches the recipient, otherwise Arabic (FR-042); unit tests for a matching user, a non-user address and a mixed recipient list (one email per language)
- [ ] T101 [US10] Switch `apps/admin/src/i18n/language-context.tsx` to the saved `adminLanguage` from the signed-in profile (fallback `ar` before sign-in), set `<html lang dir>`, replace the manual direction switch in `apps/admin/src/context/direction-provider.tsx` and the config drawer with a language switch that saves to the profile; send `Accept-Language` on every API request from the admin HTTP client
- [ ] T102 [P] [US10] Translate `apps/admin/src/components/**` (layout, sidebar data, cms form, tables, dialogs), `apps/admin/src/routes/**` (page titles such as `routes/_authenticated/monitoring/errors.tsx`), `apps/admin/src/lib/**` (messages such as `handle-server-error.ts`, `reauthenticate.ts`), `apps/admin/src/hooks/**`, `apps/admin/src/context/**` and `apps/admin/src/stores/**`, and add them to the lint rule's folders (non-TSX message strings are moved to dictionary keys and checked by the T109 route walk)
- [ ] T103 [P] [US10] Translate `apps/admin/src/features/{auth,errors,user,users}/**` and add them to the lint rule
- [ ] T104 [P] [US10] Translate `apps/admin/src/features/{dashboard,monitoring}/**` and add them to the lint rule
- [ ] T105 [P] [US10] Translate `apps/admin/src/features/{services,sectors,site-content,home,about-page,contact-page,estimator,content}/**` and the field definitions those features own (labels in their field configs; shared field components under `components/cms/form` belong to T102 only) and add them to the lint rule
- [ ] T106 [P] [US10] Translate `apps/admin/src/features/{news,authors,article-categories,careers,job-departments}/**` and add them to the lint rule
- [ ] T107 [P] [US10] Translate `apps/admin/src/features/{leads,redirects,settings}/**` (the contact submissions screen lives only under `routes/_authenticated/contact-submissions/`, covered by T102) and add them to the lint rule
- [ ] T108 [US10] Map shared Zod validation messages to dictionary keys in the admin form error renderer (`apps/admin/src/components/cms/form/ErrorSummary.tsx` and field errors) so validation errors appear in Arabic
- [ ] T109 [P] [US10] Admin test `apps/admin/src/i18n/__tests__/language-preference.spec.tsx` (switch, persistence, existing user starts in English, new user in Arabic) and Playwright `e2e/specs/21-admin-arabic.spec.ts` walking every route in `routeTree.gen.ts` in Arabic and asserting no element text matches an English-word pattern outside content fields (Q9)

---

## Phase 12: Polish & Cross-Cutting

- [ ] T110 Update `docs/admin-guide/` with pages for Audit Log, Reorder, Preview (including the 30-minute shareable link), System controls, Leads follow-up, CV viewing, Media library, History, Language (Arabic and English)
- [ ] T111 [P] Update `docs/STATUS.md` with the feature's status and `docs/compliance/` with the audit trail description (what is recorded, 5-year retention, append-only, no personal data)
- [ ] T112 [P] In `docs/DEPLOY_VPS.md`: document the deploy steps (`audit:migrate-history` after B1, `media:backfill` after B7) (no database-level grant change is suggested: the prune job runs as the application's database user, so revoking DELETE would break it; append-only is enforced in code by T012)
- [ ] T113 Run quickstart Q1–Q10 on a clean checkout (fresh worktree build + all tests) and record results in `specs/005-admin-operations/reviews/validation.md`

---

## Dependencies & Execution Order

- **Phase 1 → Phase 2 → all stories.** Phase 2 holds the audit infrastructure (every story records events), the admin
  i18n foundation (every new screen uses it) and the section-save context (US1 and US9 need it).
- **US1 (Phase 3)** first: it is the MVP and its explicit events are what later stories extend.
- **US2 (Phase 4)** after US1 (uses `content.reorder`). Pre-launch = Phases 1–4.
- **US3, US4, US7, US8, US9** are independent of each other after Phase 2; **US6** needs T058–T059 (system-settings
  section and system controller) from US4.
- **US10 (Phase 11)** last: it translates the screens that existed before this feature (new ones are bilingual
  already); T098–T100 can start earlier.
- **Shared files** (root `package.json`, `pnpm-lock.yaml` from T095, `turbo.json`, `.github/workflows/**`) change in
  their own commit and are called out in the PR (CLAUDE.md). `apps/web` changes (T052, T061, T062) are called out in
  the B3 and B4 PRs.

### Within each story

Schema/model → shared contract → service → controller → API e2e → admin client → admin UI → admin tests → Playwright.

## Parallel Examples

- **Phase 2**: T005, T007 alongside T004/T006; T013–T016 (admin) in parallel with T004–T012 (API); T017 after T009.
- **US1**: T026, T027, T028, T029 in parallel (different services) after T023–T025; T018–T021 written in parallel
  with them; T035 and T038 in parallel with T036.
- **US10**: T102–T107 in parallel (separate folders) once T101 is in.
- **Across stories** (after B2): US3, US4, US7, US8, US9 can run as parallel worktrees if agy capacity allows; merge
  order then follows the batch list.

## Implementation Strategy

1. **MVP (pre-launch)**: Phases 1–3 (B1), validate Q1, ship with the history migration step; then Phase 4 (B2),
   validate Q2, ship.
2. **After launch**: B3 → B8 in order, each validated by its quickstart scenario and reviewed against the spec before
   the next starts.
3. **Last**: B9 (Arabic admin for the existing screens), then Phase 12.

**Task count**: 113 (Setup 3, Foundational 14, US1 22, US2 9, US3 9, US4 7, US6 10, US7 6, US8 10, US9 7, US10 12,
Polish 4).
