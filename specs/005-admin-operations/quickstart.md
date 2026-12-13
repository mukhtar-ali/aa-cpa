# Quickstart & Validation: Admin Operations and Compliance Upgrades

**Prerequisites**: seeded local stack (`pnpm dev`: API :3001, admin, web :3000), MariaDB/MySQL with migrations
applied, two admin users: **A** with every permission, **B** with content and leads permissions only (no audit, no
system control, no media manage). Automated gates per batch: `pnpm --filter api test`, `pnpm --filter api test:e2e`
(erases `DATABASE_URL_TEST`; ask before each run), `pnpm --filter admin test`, `pnpm --filter web test`, lint,
type-check, build; Playwright specs in `e2e/specs/NN-*.spec.ts` (new ones numbered 15 to 21). Each scenario below is run in Arabic and English.

- **Q1 Audit (Story 1)**: as B, download a CV, change an estimator price, publish and delete a test service, change a
  redirect; as A, export a lead's data and erase it; fail sign-in 3 times then succeed; create and edit a test sector. As A open Audit Log: each event is
  found by filter (actor, action, item, date) within 1 minute; the pricing event shows old/new values; no event shows a
  lead's or candidate's name, email, phone or CV content; the erasure shows the hashed email; the sector create/edit events show its name and the changed fields; hiding an office records `content.unpublish`;
  searching the attempted email address finds the three failed sign-ins and the successful one. As B: Audit Log is not in
  the menu and its address returns 403. API: no update/delete route exists for audit events (e2e asserts 404/405).
  Fail-closed: with the audit insert forced to fail (test double), each sensitive action is refused and leaves no change:
  CV download (no link issued), PDPL export, erasure, estimator pricing, publish, delete, permission change.
  Volume: with 1,000,000 seeded events, a filtered page (actor + date range) returns in under 1 s.
- **Q2 Ordering (Story 2)**: for each of Services, Sectors, FAQs (each scope), Offices, Client Logos, Credentials,
  Testimonials: open Reorder, move the last item first by drag, by keyboard (Space, arrows, Space) and by buttons;
  save; unpublished items appear in the dialog and keep their place; the admin list and the public page (both languages) show the new order within 2 minutes. Close without saving
  → unchanged. Two tabs: save in tab 1, then tab 2 → conflict message and the current order. axe: no serious/critical.
- **Q3 Preview (Story 3)**: edit Home hero, About, Contact, Site Content and each Legal page without saving → Preview
  shows the change in each language; a private window shows the saved page; the preview link opened in another browser works
  until it expires and, after 30 minutes, shows nothing private; invalid data → the same errors as Save, no preview.
- **Q4 System controls (Story 4)**: as A, maintenance on with an Arabic/English message → visitors see it within one
  minute; A's preview (valid preview link) still shows pages; a browser that only sets `cpa_preview=1` by hand still gets the
  maintenance page; `/api/health` is 200. Set `endsAt` two minutes ahead → site returns by
  itself. Maintenance off → normal. Change a value directly in the database, press Refresh → page shows it; stop the
  web app, press Refresh → failure reported. Both actions in Audit Log. As B: Settings shows neither control; `/api/admin/system/maintenance` and GET/PUT
  `/api/admin/sections/system-settings` answer 403 (also for a user holding `manage_content`).
- **Q5 Leads (Story 6)**: select 20 leads, set "contacted" and assignee in one action (< 30 s; the API e2e also asserts 200 leads in
  under 5 s); each lead's timeline
  shows the change with who/when; add a note → timeline. Lead with `05…` mobile → WhatsApp opens `wa.me/9665…` with the
  greeting in the lead's language; lead without mobile → no WhatsApp button; Email opens `mailto:` with subject and
  greeting. Follow-up appears in the timeline. Delete one lead between selecting and confirming → the rest succeed and
  the failure is named. User with view-only leads permission: no bulk actions.
- **Q6 Applications (Story 7)**: open a PDF CV → shown inside the admin, Audit Log has `cv.view`; open a Word CV → only
  download offered; wait past the link expiry and reload the frame → not reachable. Select 3 applications → reject in
  one action; the Audit Log has one `application.update` for each of the three plus the bulk summary. Repeat the
  inline view with the local-storage driver and with S3: the PDF shows in the frame in both.
- **Q7 Media (Story 8)**: after the backfill, the library lists all existing public images with usages and no CVs.
  Reuse the About office photo on Contact from the library (< 30 s) → alt text carried over. Edit its alt in the
  library → both places updated; a place with its own alt keeps it (result reports counts). Delete an image in use →
  refused with its usages; unused filter → delete → audited, file gone.
- **Q8 Revisions (Story 9)**: save the Privacy Policy twice and estimator pricing twice; History lists each save with
  who/when; compare highlights changed words in both languages; restore the first → public page shows it, a new
  revision and a `revision.restore` audit event exist. A snapshot that no longer validates → restore refused with
  reasons.
- **Q9 Arabic admin (Story 10)**: an existing user starts in English after the migration; a new user starts in Arabic.
  Set B to Arabic; visit every admin route (list from `routeTree.gen.ts`): no English
  interface text (content stays as entered), layout RTL, dates/numbers Arabic-formatted; sign in on another browser →
  still Arabic; password-reset email in Arabic. `pnpm --filter admin lint` passes with `react/jsx-no-literals` on for
  all admin folders; type-check fails if an Arabic key is missing (verify by deleting one key locally).
- **Q10 Regression**: existing API e2e, admin and web suites pass; public pages unchanged in Figma parity spot checks
  (Home, Services, Contact at 1512 Arabic) — only maintenance and preview behaviour differ.
