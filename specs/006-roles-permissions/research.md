# Research and decisions: Roles and Permissions (006)

## R1. The permission catalogue stays in code; roles are lists of it
**Decision**: `PermissionEnum` remains the fixed catalogue (constitution V). A `Role` stores a list of its values. The
auth guard already reads the user on every request: it now reads the user's role and puts the role's permissions on
`request.user.permissions`. Guards, in-code checks and the admin keep working on the same list.
**Rationale**: the smallest change that satisfies FR-006 and SC-004 (no permissions in the token, no cache).
**Rejected**: a permission table with rows per role (no gain: the catalogue only changes with releases); roles in the
token (change would wait for the token to expire).

## R2. Super Admin is a flag, not a list
`Role.isSuperAdmin` gives `ALL_PERMISSIONS` as computed at request time, so a permission added by a later release is
held at once (spec edge case). The role cannot be edited, renamed, copied over or deleted.

## R3. Conversion runs by itself at API start
**Decision**: `main.ts` runs it before the API listens (not a module hook: tests that replace the database would run
it). Every user without a role is given one
(idempotent): holders of everything that existed before this release get Super Admin (the four permissions of 005
are not required: the seed may not have run yet); empty sets get "No access";
identical sets share a role named "Converted role N" / "دور محوّل N". It logs the roles and holders and writes audit
events as `system`.
**Rationale**: a manual script would leave a window in which staff have no role and are locked out.
**Rollback**: `users.permissions` is left in the database, unused; the previous release still works with it.

## R4. Mapping old permissions to new (conversion only)

| Held before | Holds after |
| --- | --- |
| `services|sectors|news|careers.update` | the same, plus that area's `publish` |
| `site_content.view` | `site_content.view`, `pages.view` |
| `site_content.update` | `site_content.create/update/delete/publish`, `pages.update/publish` |
| `seo.view`, `seo.update` (redirects only) | redirects: `seo.view`; `seo.create/update/delete` |
| `estimator.update` | `estimator.view/update` |
| `settings.notifications` | `notification_settings.view/update`, `email_delivery.view/update` |
| `media.manage` | `media.view/update/delete` |
| `permissions.update` | `roles.view/create/update/delete`, `users.update` |
| `users.update` without it | nothing (no route used it; it now allows assigning roles) |
| `manage_content` | `pages.view/update/publish`, `page_seo.view/update`, `notification_settings.view/update`, `system_settings.view/update`, `estimator.view/update` |

Anything else is kept while the catalogue has it. The code is `apps/api/src/roles/role-mapping.ts`.

**Accepted differences**, all from the spec: uploading is open to anyone who adds or edits content (FR-008); a preview
link needs the right to edit that kind of content, so content editors gain it, and someone who held only
`manage_content` can no longer request one for a service, sector, article or job.

`manage_content`, `settings.notifications`, `permissions.update` and `media.manage` left the catalogue. The old
`strip-legacy-permissions` script and helper are deleted.

## R5. Where the Publish rule is enforced
**Decision**: one rule, `assertMayChangeLive(area)`, reading the actor from the request context:
- content items: inside `ContentAuditService.change/create` and `reorder`, which every content write already goes
  through; refused when the item is live before or after the write. The transaction rolls back.
- service update (the one write outside those transactions): checked before writing.
- page sections: the section save requires `update` and `publish` of Site content.
- jobs reorder and the old careers page-settings route: `careers.publish`.
"Live" means `isPublished && !isDeleted`; types with no publish flag (authors, article categories, job departments)
count as live for edit and delete, not for create. A create without Publish that asks to be published is refused with a
clear message (not silently changed to a draft). No actor (scripts, cron) means no check.
**Rejected**: a check in each controller (about sixty places, easy to miss one).

## R6. Assigning and editing roles safely (FR-005)
`covers(actor, set)` = the actor holds every permission in `set`. Role create/update: covers the new ticks, and for an
update also the old ones. Not on one's own role. Assign: covers the chosen role and the target's current role; never
oneself. Deactivate and delete: covers the target's role. The last active Super Admin cannot be moved, deactivated or
deleted (checked inside the transaction).

## R7. Concurrent edits
`Role.version` is sent back on update; a stale version answers 409 with the current role.

## R8. Legacy content routes
The about/home/contact/page-hero/careers-page routes are not called by the admin or the website. They are kept and
mapped (Site content or Careers) rather than removed, so this feature changes access only.
