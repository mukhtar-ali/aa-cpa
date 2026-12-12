# API contract: Roles and Permissions (006)

Shared Zod schemas in `packages/shared/src/validations/role.schema.ts`.

## New routes (`/api/admin/roles`)
| Route | Needs | Notes |
| --- | --- | --- |
| GET `/api/admin/roles` | `roles.view` or `users.create` or `users.update` | each with user count and `assignable` for the caller |
| GET `/api/admin/roles/:id` | `roles.view` | with its users' names |
| POST `/api/admin/roles` | `roles.create` | 403 if a tick the caller lacks; 409 duplicate name |
| PUT `/api/admin/roles/:id` | `roles.update` | body has `version` (409 if stale); 403 for Super Admin or own role |
| DELETE `/api/admin/roles/:id` | `roles.delete` | 409 with user names while in use |
| PUT `/api/admin/users/:id/role` | `users.update` | rules R6 |

Copy is done by the admin screen (create pre-filled from a role).

## Changed
- POST create user: `roleId` required; choosing anything but "No access" also needs `users.update`.
- `users/update-permissions` and `users/permissions/:userId`: removed.
- GET profile: `premissions` = the role's permissions; adds `role: { id, nameAr, nameEn }`.
- GET users: adds `role`.

## Permission per existing route after the change
| Routes | Needs |
| --- | --- |
| services, sectors, news, careers: list/get | `.view` |
| create | `.create` (+ `.publish` to create already published) |
| update, delete | `.update` / `.delete` (+ `.publish` when the item is live) |
| publish/unpublish | `.publish` |
| reorder | `.update` + `.publish` |
| authors, categories (news); departments (careers) | as their area; edit/delete + `.publish` |
| offices, testimonials, logos, credentials, FAQs | `site_content.view/create/update/delete` (+ `publish` as above) |
| GET section | pages: `site_content.view`; estimator: `estimator.view`; notification/spam: `settings.view` |
| PUT section, preview draft | pages: `site_content.update` + `publish` (preview: `update` only); estimator: `estimator.update`; settings: `settings.update` |
| legacy about/home/contact/page-hero | `site_content.view` / `update`+`publish` |
| legacy careers page settings | `careers.view` / `update`+`publish` |
| SEO by page, global SEO | `seo.view` / `seo.update` |
| redirects | `seo.view`; create/import `seo.create`; update `seo.update`; delete `seo.delete` |
| email settings and test, website info | `settings.view` / `settings.update` |
| outbox list / retry | `settings.view` / `settings.update` |
| upload image, video, PDF | any of `create`/`update` in services, sectors, news, careers, site content |
| preview token | `update` of the kind's area (page: site content) |
| leads, applications, audit, monitoring, users, privacy | unchanged |

"Any of" routes use one new guard option; every other route keeps "all of".
