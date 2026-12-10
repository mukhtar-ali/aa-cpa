# Implementation Plan: Admin Operations and Compliance Upgrades

**Branch**: `005-admin-operations` | **Date**: 2026-12-10 | **Spec**: [spec.md](./spec.md)

**Implementer**: Claude, directly on `staging` in batches (one commit or a few per batch, not pushed until reviewed): owner decision 2026-12-10, overriding the branch-per-feature and agy-implements defaults for this feature. This is a backend-area run
(`packages/shared/**`, `apps/api/**`, `apps/admin/**`); the only `apps/web/**` changes are the preview token field in
Story 3 (B3) and maintenance/refresh in Story 4 (B4), each called out in its PR. **Planner/reviewer**: Claude.

## Summary

Nine admin stories (two-factor deferred): an append-only audit trail with an Audit Log screen, reorder screens for
every ordered collection, preview of unsaved page edits, refresh/maintenance controls, faster lead and application
handling, a media library, revision history for Legal pages and pricing, and an Arabic admin interface. The approach
reuses what exists: the global admin-write interceptor pattern for auditing every write, the existing reorder
endpoints and `SortableList`, the signed preview token, the revalidation outbox, the `Section` store for settings, and
`@nestjs/schedule` for retention. One new runtime dependency (`diff`, for revision comparison).

## Technical Context

**Language/Version**: TypeScript 5 (strict), Node 22; NestJS 11 API, Vite + React admin (TanStack Router/Query/Table,
shadcn/ui), Next.js 16 web (one change).
**Primary Dependencies**: existing; new `diff` (jsdiff) in `apps/admin` only (research R10).
**Storage**: MySQL 8 / MariaDB via Prisma 6. New tables `AuditEvent`, `PreviewDraft`, `LeadActivity`, `MediaAsset`,
`MediaUsage`, `ContentRevision`; new column `User.adminLanguage`; new section type `system-settings`.
**Testing**: Jest unit + e2e (API; every new endpoint: validation, auth, RBAC), Vitest + Testing Library + axe
(admin), Playwright admin journeys (`e2e/specs/NN-*.spec.ts`, new ones 15–21), web unit tests for the proxy change.
**Target Platform**: existing Docker/VPS deployment; no infrastructure change.
**Project Type**: monorepo web application (API + admin SPA + public site).
**Performance Goals**: Audit Log filter results < 1 s for 1M events (indexed, cursor pagination); bulk update of 200
items < 5 s; maintenance takes effect < 60 s.
**Constraints**: no public-site design change; no personal data in audit events; audit fail-closed for sensitive
actions; Arabic-first.
**Scale/Scope**: ~10 admins, ~100k audit events/year, a few thousand images; ~240 admin screens/components to
translate.

## Constitution Check

| Principle | Status | Evidence |
| --- | --- | --- |
| I Figma | PASS | Admin screens are not in Figma's approved public frames; the admin follows its existing shadcn/ui system. Public site design untouched (Q10). |
| II Design system | PASS | No public UI added; the maintenance page already exists (only its message becomes CMS-driven). |
| III Bilingual | PASS | Admin dictionaries, `useT`, `Intl` formatting and the no-literals lint rule are built in Phase 2 (R11), so every new screen is bilingual from the start; Story 10 translates the existing screens. New settings (maintenance, follow-up templates, alt text) are bilingual. |
| IV Accessibility | PASS | Reorder keyboard/announcements reuse `SortableList`; all new screens axe-checked in both directions (FR-043, Q2–Q9). |
| V Contract-first | PASS | Every new endpoint has a Zod schema in `@repo/shared` (contracts/api-additions.md); all gated by `PermissionEnum` (R12). |
| VI Tests | PASS | Unit + e2e per endpoint, admin component tests with axe, Playwright journeys Q1–Q9. |
| VII Performance/SEO | PASS | Previews `noindex` (existing); maintenance answers 503 as today; no public page weight change. |
| VIII Security/privacy | PASS | Audit trail (PDPL accountability), redaction allow-lists (R3), CV inline still signed and audited, framing allowed for the admin origin only on that one response (R8), maintenance bypass only with a verified preview token (R7), preview links expire after 30 minutes like the existing ones (R6, owner decision), private files never in the media library (FR-034). |

Post-design re-check: PASS; one recorded exception in Complexity Tracking (volume test outside CI).

## Delivery batches (one PR each, in order)

| Batch | Stories | Areas | Depends on |
| --- | --- | --- | --- |
| B1 | Admin i18n foundation; Story 1 audit (API: table, service, interceptor, explicit events, section-save context, retention, migration of old records run at deploy; admin: Audit Log screen) | shared, api, admin | — |
| B2 | Story 2 ordering (admin `ReorderDialog`; API `expected` check + `content.reorder` events) | shared, api, admin | B1 (events) |
| **Pre-launch line** | B1 + B2 | | |
| B3 | Story 3 preview drafts (+ `apps/web` preview token field) | shared, api, admin, web | B1 (i18n foundation, section-save context) |
| B4 | Story 4 system controls (+ `apps/web` proxy and `site` tag) | shared, api, admin, web | B1 |
| B5 | Story 6 leads (bulk, activity, follow-up, templates) | shared, api, admin | B1, B4 (settings section) |
| B6 | Story 7 applications (inline CV, bulk) | shared, api, admin | B1 |
| B7 | Story 8 media library (+ backfill script) | shared, api, admin | B1 |
| B8 | Story 9 revisions | shared, api, admin | B1 |
| B9 | Story 10 Arabic admin: language preference, emails, translation of the existing screens (one sub-batch per folder) | api (language column, emails), admin | after B1–B8 (new screens are already bilingual) |

## Project Structure

### Documentation (this feature)

```text
specs/005-admin-operations/
├── spec.md · plan.md · research.md (R1–R12) · data-model.md · quickstart.md (Q1–Q10)
├── contracts/api-additions.md
├── checklists/requirements.md
└── tasks.md
```

### Source Code

```text
packages/shared/src/
├── enums/premissions.enum.ts                       # + audit.view, audit.export, system.control, media.manage
├── utils/endpoint.ts                               # new paths
└── validations/{audit,reorder,system,bulk,media,revision}.schema.ts (new), {preview,lead,user}.schema.ts (changed)

apps/api/
├── prisma/schema.prisma + migrations               # AuditEvent, PreviewDraft, LeadActivity, MediaAsset, MediaUsage, ContentRevision, User.adminLanguage
├── src/audit/{audit.module,audit.service,audit.controller,audit-on-write.interceptor,audit-redaction,audit-prune.cron}.ts
├── src/system/{system.module,system.controller,system.service}.ts          # maintenance, refresh, follow-up templates
├── src/preview/{preview-drafts.service,…}                                  # draftId tokens, draft substitution
├── src/leads/{lead-activity.service, bulk}  · src/careers/services/{bulk-applications,…}
├── src/media/{media.module,media.service,media-usage-indexer,media.controller}.ts
├── src/revisions/{revisions.module,revisions.service,revisions.controller}.ts
├── src/section/section.service.ts                  # revision + audit hooks on updateSection
└── src/scripts/{migrate-audit-history,backfill-media}.ts

apps/admin/src/
├── i18n/{en,ar}.ts, i18n/use-t.ts, i18n/format.ts  # B1 (foundation); B9 fills existing screens
├── components/cms/{ReorderDialog,PreviewDraftButton,MediaPicker,RevisionHistory}.tsx
├── features/{audit,media}/ (new) · features/{leads,careers,settings,services,sectors,site-content,estimator}/ (changed); Home, About, Contact and Legal pages get Preview through `components/cms/form/SectionEditor.tsx`
└── routes/_authenticated/{audit,media}/index.tsx, settings/system.tsx (new)

apps/web/
├── proxy.ts                                        # maintenance from API (B4)
└── src/lib/api/*                                   # default `site` tag (B4)
```

**Structure Decision**: Existing monorepo layout; new API modules follow the per-feature NestJS module pattern
(`reference/`, `redirects/`); new admin features follow `features/<name>` + `routes/_authenticated/<name>`.

## Complexity Tracking

| Violation | Why Needed | Simpler Alternative Rejected Because |
| --- | --- | --- |
| Constitution VI ("a task is not done until its tests pass in CI"): the 1M-event Audit Log volume test (T021 in tasks.md) is excluded from the CI e2e run | Seeding 1,000,000 rows takes minutes and a large test database on every CI run | A scheduled CI job adds a workflow file and a persistent large database for one check; instead the test is run by hand before the B1 PR and before each release and its timings are pasted into the PR |
