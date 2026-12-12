# Data model: Roles and Permissions (006)

## Role (new)
| Field | Type | Rules |
| --- | --- | --- |
| id | uuid | |
| nameAr, nameEn | string(80) | required, each unique |
| description | string(300)? | |
| permissions | Json (string[]) | values of `PermissionEnum`; closed under "needs View"; ignored for Super Admin |
| isSuperAdmin | boolean | true for exactly one row, created by the conversion/seed |
| version | int | +1 on every update |
| createdAt, updatedAt | DateTime | |

## User (changed)
- `roleId String?` → `Role` (restrict on delete). Nullable only so the column can be added; the conversion fills it and
  the application always sets it. A user without a role has no permissions.
- `permissions` stays in the table, no longer read or written (dropped in a later release).

## Permission catalogue (`PermissionEnum`)
Grid: areas × actions, listed in `packages/shared/src/constants/permission-areas.ts` (`PERMISSION_AREAS`), which drives
the grid, the "needs View" rule and validation. New areas in the catalogue: `pages`, `page_seo`,
`notification_settings`, `email_delivery`, `system_settings`, `roles`; new actions: `publish` on content,
`create|delete` on reference lists and redirects, `estimator.view`, `media.view|update|delete`. Redirects keep the
`admin_portal.seo.*` values.

## Audit (changed)
Actions `role.create`, `role.update` (changes: added and removed ticks), `role.delete`, `user.role` (from, to); target
type `role`. `user.permissions` stays in the list for past events.
