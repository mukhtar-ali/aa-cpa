---
description: "Tasks for feature 006: Roles and Permissions"
---

# Tasks: Roles and Permissions

**Input**: [spec.md](spec.md), [plan.md](plan.md), [research.md](research.md), [data-model.md](data-model.md),
[contracts/api.md](contracts/api.md), [quickstart.md](quickstart.md). Tests are required (constitution VI).

**Batches**: R1 = Phases 1–2, R2 = Phase 3, R3 = Phases 4–5. Released together.

## Phase 1: Setup (catalogue and data)

- [x] T001 Change `packages/shared/src/enums/premissions.enum.ts` per data-model.md (add the new values, remove `manage_content`, `settings.notifications`, `permissions.update`, `media.manage`; update `PERMISSIONS_UI` and `ALL_PERMISSIONS`)
- [x] T002 Create `packages/shared/src/constants/permission-areas.ts` (`PERMISSION_AREAS`: each area of the spec table with its actions and permission; `withRequiredViews(list)`; `CONTENT_EDIT_PERMISSIONS` for uploads), with unit test
- [x] T003 [P] Create `packages/shared/src/validations/role.schema.ts` (create, update with `version`, assign, list item) and add `roles` endpoints to `packages/shared/src/utils/endpoint.ts`
- [x] T004 Add `Role` model and `User.roleId` to `apps/api/prisma/schema.prisma` with migration; add `role` audit target and `role.create|update|delete`, `user.role` actions in shared and admin dictionaries

## Phase 2: Conversion and enforcement (US3; blocks everything)

**Goal**: everyone keeps exactly their access, now through roles. **Independent test**: quickstart Q1.

- [x] T005 [US3] `apps/api/src/roles/role-conversion.ts`: mapping of research R4 and grouping of R3, idempotent, run on application bootstrap, audited as system; unit tests for every row of the mapping
- [x] T006 [US3] `apps/api/src/auth/guards/auth.guard.ts` reads the role and sets `request.user.permissions` (Super Admin: all; no role: none); `permissions.guard.ts` gains "any of" (`ProtectedWithAnyPermission`)
- [x] T007 [US3] Read permissions through the role everywhere else: `users.service.ts` (`listStaffWith`, `assertCanManage`, `getPermissions`), `common/assignee.ts`, `auth.service.ts` profile (`premissions`, `role`), privacy checks
- [x] T008 [US3] Map every route per contracts/api.md: `resource`, `seo`, `section` (legacy and email settings), `page-hero`, `preview`, `outbox`, `careers` page settings, `redirects`, reference controllers, `section/section-permissions.ts`
- [x] T009 [US3] Seed: create Super Admin and "No access" roles, give the seeded admin Super Admin; delete both `strip-legacy-permissions.ts` files and their spec
- [x] T010 [US3] Admin: replace `manage_content`, `settings.notifications`, `permissions.update` in sidebar, route guards and components with the new values
- [x] T011 [US3] e2e helpers and existing specs: create users with a role (`makeUser` in `audit-e2e-helpers.ts`; mocked specs return a role)
- [x] T012 [US3] API e2e `test/roles-conversion.e2e-spec.ts` (Q1: before and after allowed routes are equal for each sample user; second run changes nothing) and `test/route-permissions.e2e-spec.ts` (every protected route allowed with its tick, refused without it, SC-003)

**Checkpoint**: R1 commit. (T003 is built with its first users in R2.)

## Phase 3: Roles screen and assignment (US1, US2; P1)

**Independent test**: quickstart Q2 and Q3.

- [x] T013 [US1] `apps/api/src/roles/` controller and service: list, get, create, update (version), delete; rules R6, R7; audit events in the same transaction
- [x] T014 [US2] `PUT /api/admin/users/:id/role` and `roleId` on create user, with R6 (last Super Admin, not oneself); remove update-permissions routes; guard deactivate and delete
- [x] T015 [P] [US1] API e2e `test/admin-roles.e2e-spec.ts`: every acceptance scenario of US1 and US2, and a role change enforced on the next request
- [x] T016 [US1] Admin `features/roles/` (list, editor grid from `PERMISSION_AREAS`, copy, delete), route `_authenticated/roles`, sidebar entry, client `lib/roles-api.ts`, en/ar strings
- [x] T017 [US2] Admin users: Role column and role choice in the add and row actions; remove the permissions dialog and bulk permission actions
- [x] T018 [P] [US1] Admin tests: ticking Add ticks View; ticks not held are disabled; Super Admin read-only; Arabic render

**Checkpoint**: R2 commit.

## Phase 4: Publish rule (US4; P2)

**Independent test**: quickstart Q4.

- [ ] T019 [US4] `apps/api/src/audit/live-content.ts` (`assertMayChangeLive(area)`) applied per research R5: `content-audit.service.ts`, service update, section save, jobs reorder, careers page settings; unit tests
- [ ] T020 [US4] API e2e `test/publish-rule.e2e-spec.ts`: per content type, without Publish: create draft allowed, create published, publish, edit live, delete live and reorder refused; edit and delete draft allowed; page save refused, preview allowed
- [ ] T021 [US4] Admin: hide publish controls, send drafts, and replace Save/Delete on live items and page sections with a note that putting it on the website needs Publish

## Phase 5: Admin shows only what the role allows (US5; P2)

**Independent test**: quickstart Q5 and Q6.

- [ ] T022 [US5] Gate every Add, Edit, Delete, Reorder, Export and tab by its tick (`ResourceManager`, news, careers, leads, applications, redirects, settings, SEO tabs); uploads shown to any content editor
- [ ] T023 [P] [US5] Admin tests: per area, a View-only user sees no change controls; route guards refuse missing areas
- [ ] T024 [US5] Playwright `e2e/specs/18-admin-roles.spec.ts` (Q2, Q3, Q5, Q6 with axe)
- [ ] T025 `docs/DEPLOY_VPS.md`: what the first start does to users; README permission notes

**Checkpoint**: R3 commit.

## Dependencies
Phase 1 → Phase 2 → Phase 3 → Phase 4 → Phase 5. Within a phase, [P] tasks touch separate files.
