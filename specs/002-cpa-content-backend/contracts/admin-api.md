# Admin API contract (`apps/api`, consumed by `apps/admin`)

**Feature**: `002-cpa-content-backend`

All routes require auth (existing JWT + refresh rotation) and `@ProtectedWithPermissions(...)`. Bodies are
validated with the shared `*FormSchema`; responses use `*AdminSchema` (multi-language `{ ar, en }` values,
`translationStatus`). Lists accept `PaginationParamsSchema` + entity filters; all lists support `q` search on
Arabic and English titles.

## CRUD pattern (per entity)

`GET /api/admin/<entity>` · `GET /api/admin/<entity>/:id` · `POST /api/admin/<entity>` ·
`PUT /api/admin/<entity>/:id` · `DELETE /api/admin/<entity>/:id` (soft) ·
`PATCH /api/admin/<entity>/reorder` body `{ ids: string[] }` · `PATCH /api/admin/<entity>/:id/publish` body
`{ isPublished: boolean; publishedAt?: string }` (enforces Arabic publish guard).

| Entity path | Permission prefix | Form schema |
| --- | --- | --- |
| `services` | `admin_portal.services.*` | `ServiceFormSchema` |
| `sectors` | `admin_portal.sectors.*` | `SectorFormSchema` |
| `news` (Articles; existing paths kept) | `admin_portal.news.*` | `NewsFormSchema` (extended) |
| `article-categories` | `admin_portal.news.*` | `ArticleCategoryFormSchema` |
| `authors` | `admin_portal.news.*` | `AuthorFormSchema` |
| `jobs` (existing paths kept) | `admin_portal.careers.*` | `JobFormSchema` (extended) |
| `job-departments` | `admin_portal.careers.*` | `JobDepartmentFormSchema` |
| `offices`, `testimonials`, `client-logos`, `credentials`, `faqs` | `admin_portal.site_content.*` | respective `*FormSchema` |

Deleting a Service/Sector/Category/Department/Office that is referenced returns `409` with the referencing items.

## Sections

`GET /api/admin/sections/:type` · `PUT /api/admin/sections/:type` — `:type` ∈ data-model "Section singletons";
body validated by the mapped schema; permission `site_content.update` (`estimator-config` → `estimator.update`,
`notification-settings`/`spam-settings` → `settings.notifications`). `GET` answers only those types (404 for anything
else, so other stored settings such as the mail server are not readable here), and reading
`notification-settings`/`spam-settings` needs `settings.notifications` too. Data saved in an earlier shape is mapped to
the current one on read.

## Leads & applications

| Method & path | Permission | Notes |
| --- | --- | --- |
| GET `/api/admin/leads?status=&source=&serviceId=&assignedToId=&from=&to=` | leads.view | the admin's "Inquiries": `source` = `contact`, `quote`, `estimator` or `service_page`; `service` as `{ id, title: { ar, en } }` |
| GET `/api/admin/leads/:id` | leads.view | includes consent record |
| PATCH `/api/admin/leads/:id` `{ status?, assignedToId? }` | leads.update | |
| POST `/api/admin/leads/:id/notes` `{ body }` | leads.update | |
| GET `/api/admin/leads/export.csv?…filters` | leads.export | UTF-8 BOM for Excel Arabic |
| GET `/api/admin/applications?jobId=&status=` | applications.view | |
| GET `/api/admin/applications/:id` · PATCH · notes · export.csv | applications.* | |
| GET `/api/admin/applications/:id/resume` | applications.view | 302 to signed URL (5 min), audited |
| POST `/api/admin/privacy/export` `{ email }` | leads.erase or applications.erase | JSON of all records for the email |
| POST `/api/admin/privacy/erase` `{ email, confirm: true }` | leads.erase and applications.erase | deletes, writes `ErasureLog` |

## Operations

| Method & path | Permission | Notes |
| --- | --- | --- |
| POST `/api/preview/token` `{ kind: 'page' \| 'service' \| 'sector' \| 'article' \| 'job'; key }` | manage_content | returns `{ url }` to the web preview route |
| GET `/api/admin/outbox?status=failed` · POST `/api/admin/outbox/:id/retry` | settings.notifications | email delivery health |
| GET `/api/dashboard/stats` | existing | updated: new leads (7d), open jobs, applications (7d), estimator completions (7d), failed emails |

## Amendments (2026-11-29)

- News and job forms accept `publishedAt`; a future date keeps the item hidden until then. News adds `pageImage`, jobs
  add `duration` (per language).
- Uploads: 300 per 15 minutes per address (signed-in editors). PDFs can be uploaded for any button link and for a legal
  page's `pdfUrl`.
- Rich text keeps figures and captions, picture and table sizes, text alignment and size, tables and disabled checklist
  boxes. Embeds, scripts, other form fields and positioning styles are removed.
- Notification recipients are keyed by service id (older data by slug still works).
- Every successful write by a signed-in editor queues the cache tags it makes stale (`outbox/admin-write-tags.ts`).
