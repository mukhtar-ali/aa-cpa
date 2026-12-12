# Quickstart: validating 006

Prerequisites: a database with users of several permission sets (seed plus two hand-made users), API and admin running.

- **Q1 Conversion**: note each user's permissions; start the new API; every user has a role (log lists them); sign in as
  each and compare what they can open and do. Restart: nothing changes.
- **Q2 Roles**: create a role with Services View/Add/Edit; copy, rename, delete the copy; try to delete a role in use;
  open Super Admin (read-only); as a limited role manager, check ticks you lack are disabled.
- **Q3 Assign**: with the editor signed in, change their role in another browser; their next save is refused and the
  menu follows after reload. Try to move the last Super Admin.
- **Q4 Publish**: as an editor without Publish: create a draft, edit it, try to publish; open a published item and Home:
  Save is replaced by the note, Preview works.
- **Q5 Screens**: a role with one area only: walk every menu entry and type the other addresses; upload an image.
- **Q6** Arabic: the Roles screen right to left; tick the grid with the keyboard only.

Automated: API e2e `admin-roles`, `roles-conversion`, `publish-rule`, `route-permissions` (every route allowed with its
tick, refused without it); admin tests for the grid and hidden controls; Playwright `18-admin-roles.spec.ts`.
