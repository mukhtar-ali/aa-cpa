# Implementation Plan: Roles and Permissions

**Branch**: `staging` | **Date**: 2026-12-12 | **Spec**: [spec.md](spec.md)

## Summary
Roles become admin data: a list of values from the fixed `PermissionEnum` catalogue, one role per user. The auth guard
resolves the role on every request, so existing guards keep working. A conversion at API start moves current users to
roles without changing access. Publish is split from Edit and enforced centrally. The admin gets a Roles screen with an
areas × actions grid and hides what a role does not allow.

## Technical Context
**Language**: TypeScript strict, Node 22. **Stack**: NestJS 11 + Prisma 6 (MySQL 8), Vite React admin (TanStack,
shadcn), `@repo/shared` Zod 4. **New dependencies**: none. **Testing**: Jest (API unit and e2e on the test database),
Vitest (admin), Playwright. **Scale**: under 20 roles, tens of users. **Constraints**: nobody gains or loses access at
release; `apps/web` unchanged.

## Constitution Check
| Principle | Result |
| --- | --- |
| I Figma, II Design system | Pass: admin only; no public design change |
| III Arabic-first | Pass: Roles screen and role names in both languages through the admin dictionaries |
| IV Accessibility | Pass: grid is a table with row and column headers, each box named "area, action"; axe in Playwright |
| V Contract-first | Pass: Zod schemas in shared; RBAC stays on `PermissionEnum` |
| VI Test discipline | Pass: every route has an allow and a deny check |
| VII Performance/SEO | Pass: one join added to the per-request user read |
| VIII Security | Pass: server-side checks only; no self-escalation; last Super Admin protected; audited |
| Workflow | As 005: built on `staging` in this session with the owner's agreement (CLAUDE.md names agy as implementer) |

## Project Structure
```text
packages/shared/src/  enums/premissions.enum.ts, constants/permission-areas.ts, validations/role.schema.ts
apps/api/prisma/      Role model, User.roleId, migration, seed
apps/api/src/roles/   controller, service, conversion
apps/api/src/auth/    guards resolve the role; "any of" guard option
apps/api/src/audit/   publish rule in content-audit.service.ts
apps/api/src/**       controllers mapped per contracts/api.md
apps/admin/src/       features/roles/, users (role choice), nav and guards, hidden controls
```

## Delivery batches (one commit each)
- **R1** catalogue, Role table, conversion, guard resolution, route mapping (access unchanged for everyone).
- **R2** Roles API and screen; role choice on users; old permission dialog removed.
- **R3** Publish rule (API) and the admin showing only what a role allows.

R1 to R3 are released together: between them the old permission dialog would write a list nothing reads.

## Complexity Tracking
None.
