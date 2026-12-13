# QA round 2 — admin dashboard (2026-12-02)

5 blockers, 16 major, 16 minor, 4 cosmetic. The findings below are the tester's report as written, tested **before**
the fixes in `623d907`, on round 1 batches A and B (not C). Source line references may have moved since.

Screenshots (`E/` below, temporary, may be wiped):
`/tmp/claude-0/-mnt-e-www-aa-cpa/97a08af9-8483-4b2c-bd48-9d3dc4713173/scratchpad/qa/admin/shots/`.

Checked by the reviewing session before any fix: ADM-01 to 07 and 11 to 13 (live or in code). ADM-01's
creation steps and the rest are the tester's observation only.

## Status

| Findings | Status |
|---|---|
| ADM-01 to 08 | Reported fixed in `623d907` by the fixing session (unit and API tests only, not clicked through or retested) |
| ADM-03 leftovers | Fixed (uncommitted, 2026-12-03): deleting one application also deletes its consent record and the emails about it; erasure and retention clear matching `email_outbox` rows (by address, email, lead id, application id). Acknowledgement emails now carry the record id |
| ADM-02, 04 leftovers | Fixed (uncommitted): legal section anchor ids must be lowercase-with-hyphens; the About page SEO tab (`components/page-seo-form.tsx`) shows an error instead of an empty form when loading fails |
| ADM-06 leftover | Fixed (uncommitted): Add Job, row Edit/Delete and bulk delete are hidden without the matching careers permission |
| ADM-09 (status part), 11, 12, 13, 18, 19, 21 | Fixed (uncommitted), unit-tested, not clicked through: status menu and old route follow the same transitions; inquiry search waits for a pause; numeric reset codes survive the link; "Forgot password?" on sign-in; admin writes are no longer retried; deleted names can be reused; a typed duplicate slug is a 409 on the field, generated ones get -2, -3; server reasons shown in toasts; estimator rejects non-positive fees and factors, unordered bands, spread outside 0–100 |
| ADM-03 legacy acknowledgements | Fixed and pushed (`b592f3f`): retention and single delete also remove acknowledgements queued without an application id, matched by template, recipient and creation within 5 s of the application |
| ADM-09 (rest), 10, 14, 20, 16 (office coordinates) | Built and committed (`4d0971b`..`db36d2b`, 2026-12-03), clicked through on a local build: applications show mobile, LinkedIn, motivation, CV name, consent, notes with authors, assignee, job/status filters, search (with or without the leading 0) and CSV export; enquiries get an assignee picker and service/date filters; unsaved changes are kept across tabs and asked about before leaving a page, reloading, switching list items or closing the article/job dialog; Settings > Email delivery lists sent and failed emails (no contents) with Retry; offices have latitude/longitude. Also fixed on the way: ADM-34 (long words), ADM-35 (lead search with 0) |
| ADM-17 | Done (`db36d2b`): General Info and Social Media screens removed (nothing on the website read them); /settings and /settings/social open SEO Defaults; e2e TC-SET-01/02 updated |
| ADM-20 privacy | Done (`c352264`): the delivery list shows the email type, a masked address for public recipients and an error category with its code; no subject, contents or raw server error, and only emails (page refreshes excluded) |
| ADM-15 | Built (2026-12-03), checked in the browser: Preview button on article and job rows (manage_content only). The article and job endpoints ignored the preview token header, so drafts could not be previewed until fixed |
| ADM-16 (rest) | Built, checked in the browser: article tags, related sectors and services; job benefits. News/Event tag not built (002 data-model removed it); its leftover admin column, filter and schema fields removed |
| Draft sector preview (found on the way) | Fixed (2026-12-03), checked in the browser: the sectors page accepts a sector preview token and adds only that draft; /api/sectors/:slug honours the token header. Drafts stay off the public list and pages |
| Admin heading | "News & Events" renamed to "Articles & Insights" (article list and dashboard card) |
| ADM-32 | Fixed (2026-12-05), unit-tested, not clicked through: `can-reset-password` answers `false` for an unknown or deleted email, and `reset-password` fails with the same "Invalid or expired OTP" as a wrong code, so neither tells a visitor which emails have accounts. (Response time still differs slightly: an unknown email skips one database lookup.) |
| ADM-25 | Fixed (2026-12-05), unit-tested, not clicked through: a shared rule (`isSafeLinkHref`) refuses `javascript:`, `data:`, `vbscript:` and other schemes in every saved section link (header menu and button, footer, page buttons), the office map link (http(s) only) and redirect targets (path or http(s) only). The website still filters on render |
| ADM-29 | Fixed and checked in the browser (2026-12-06): after removing a permission from the signed-in user in the database, the Reorder button disappeared when the tab regained focus (no sign-in), and came back after restoring it |
| ADM-30 | Fixed and checked in the browser (2026-12-06): a double-click on a delete confirmation sent exactly one request. Every save and delete dialog (articles, jobs, users: single, bulk, status) has the guard, as do Save permissions and the enquiry and application notes |
| ADM-22 | Fixed (pushed `cd6a346`), unit-tested and confirmed on the running API (2026-12-06): max experience below min, a published job closing in the past, and a duplicate address are refused with a message on the field; blank bullet rows are dropped |
| ADM-23 | Fixed, confirmed on the running API (2026-12-06): a 300-character title is a field error; a fake image file answers 415.. An upload under the wrong form field name now answers 400, not 500 (checked on the running API); Nest maps multer errors by message text and multer 2 words one differently |
| ADM-24 | Fixed, confirmed on the running API with an office and a job created for the test (2026-12-06): deleting an office a job uses answers 409, and works once no job uses it. Author delete is covered by a unit test only |
| ADM-26 | Fixed, confirmed on the running API (2026-12-06): a "service" FAQ without a service is refused |
| ADM-27, 28 | Fixed and checked in the browser (2026-12-06): a future-dated job shows "Scheduled" and an "English missing" badge (Arabic title shown); the status filter has a "Scheduled" option that lists only it; the public list hides it. Job postings have a **Reorder** dialog (drag by the handle, keyboard Space + arrows, or arrows; saved with a validated `PUT /api/admin/jobs/reorder`): dragging and keyboard moves both worked, and the table and public careers list follow the saved order. The shared drag list used to have a handle that did nothing; it now works. Articles have no manual order (they sort by publish date) |
| ADM-31 | Fixed (2026-12-06), checked in the browser: when the session cannot be renewed a sign-in dialog opens on top of the page and the failed request is retried after signing in, so typed text stays. A wrong password shows an error; "Go to the sign-in page" keeps the old redirect (the browser still asks before leaving a page with unsaved changes) |
| ADM-33 | Fixed and checked at 390 px wide (2026-12-06): Redirects has the standard header with the menu button; Redirects, Careers, Articles, Enquiries, SEO settings and the estimator have no sideways page scroll, and long tab rows and tables scroll inside their own box |
| ADM-36 | Fixed and checked in the browser (2026-12-06): the dashboard cards are focusable buttons; Enter on "Pending Applications" opens `/careers?tab=applications`. Recent applications show names and the charts use theme colours |
| ADM-37 | Fixed (2026-12-06, `b717142`), checked in the browser with a contrast and `aria-controls` scan of 9 screens in light and dark: the primary orange and destructive red are darker so white text reaches 4.5:1, success badge text is darker, and an inactive tab no longer points at a missing panel. Also: names on icon buttons and selects, a page title per screen. No automated axe run (the package is not installed); the scan was my own script, and text over images is not measured |
| ADM-38 | Fixed: the starter sign-in page is removed; unknown addresses show the real 404 page |
| ADM-39 | Fixed and checked in the browser (2026-12-06): plain-language rating errors; and a server field error, such as a duplicate address, is now marked on the field in the job and article dialogs (before it was only a toast) |
| ADM-40 | Fixed, unit-tested: Arabic names no longer produce usernames starting with `_` (and a 101-character overflow found on the way); no Delete on your own user row; CV downloads are offered under the original name (the stored `<uuid>-` prefix is dropped) |
| ADM-41 | Fixed, not clicked through: redirect delete uses the app dialog, the import dialog starts clean, the rich text editor follows dark mode. The `seo-global` 404 in the console on a fresh database is the intended "not saved yet" answer |
| ADM-34, 35 | See above (fixed with ADM-09 to 20) |
| ADM-22 to 41 (rest) | Nothing left open: the cosmetic findings ADM-38 to 41 are fixed (rows above) |
| Round 1: mobile without 0 | Retested 2026-12-06 on the running API: `501112224`, `0501112224`, `+966501112224` and Arabic digits all store as `+966501112224` (contact form and job application); the CSV shows the same |
| Round 1: Arabic CV names | Retested 2026-12-06: the name is stored readable, the download is offered as `السيرة_الذاتية_-_محمد.pdf` (no id prefix) and the CSV keeps it |

## Blockers

**ADM-01. English pages go blank when English text is left empty** (services, sectors, articles, jobs)
- Steps: create a published service with Arabic only, then open `/en/services/<slug>`. For a sector, create it Arabic only (English falls back correctly), then Edit and Save unchanged.
- Expected: Arabic fallback flagged `isFallback` (002 FR-012, B7).
- Actual: empty heading and title (" | Abdulrahman…"), `isFallback:false`, empty card on `/en/sectors`, blank option in the `/en/contact` service list. Articles and jobs return `title:""`.
- Evidence: E/public_en_service_blank.png.
- Source: `apps/api/src/service/services/create|update-service.service.ts`, `sector/services/update-sector.service.ts` (write `en` rows with ''), the news and job equivalents, and the mappers that treat an empty row as a translation.

**ADM-02. A legal page returns HTTP 500 after saving "Last updated" as free text**
- Steps: Site Content > Legal pages > Accessibility, enter `01/12/2026 م`, Save ("Saved").
- Actual: `/ar/accessibility` and `/en/accessibility` return 500 (`RangeError: Invalid time value` in web.log). The anchor id `Bad Anchor id!` is also accepted. The content was restored.
- Evidence: E/legal_bad_date.png.
- Source: `features/content/fields.ts` (`legalPageFields`), `LegalPageSectionSchema`, `apps/web/app/[lang]/[legal]/page.tsx`.

**ADM-03. Personal-data erasure leaves the CV file on disk and reports success**
- Steps: Inquiries > Personal data requests, enter a candidate's email, Erase. Done twice.
- Expected: B8 and the dialog's own text say the résumé is deleted.
- Actual: "Data erased", rows gone, file still in `storage/.../private/`. api.log shows `Invalid storage key`: a full URL is passed to `deleteObject`. By reading the code, the retention purge has the same fault; S3 was not tested.
- Also: deleting an application from the list leaves both the file and the consent record. The staff and acknowledgement emails in `email_outbox` keep name, email, mobile and motivation after erasure.
- Source: `apps/api/src/privacy/privacy.service.ts`, `careers/services/delete-job-application.service.ts`.

**ADM-04. Settings forms show placeholder data after a failed load, and Save overwrites the real data**
- Steps: stop the API, open Settings > General, start the API, press Save.
- Actual: no error is shown; the form holds `example@example.com` / `000-000-0000`, and these are stored with "Settings updated successfully".
- The About page SEO tab, with its load answered by a simulated 429, showed empty fields, and Save blanked the stored title and description.
- By code, Email settings and Site SEO & Tracking use the same fallback (not exercised; this could wipe SMTP settings).
- Evidence: E/down_settings.png, E/settings_load_failed.png.
- Source: `features/settings/hooks/use-website-info.ts`, `use-global-seo.ts`, `use-email-settings.ts`, `components/page-seo-form.tsx`.

**ADM-05. A redirect from `/` is accepted and takes the whole homepage away**
- Steps: Redirects > Add, From `/`, To `/about`.
- Actual: `/`, `/ar` and `/en` all redirect (308 when permanent, which browsers cache). No warning. Reproduced twice; recovery after deleting took up to about 2 minutes. Removed.
- Evidence: E/redirects.png.
- Source: redirect validation in `apps/api/src/redirects` and `packages/shared`.

## Major

**ADM-06. A `careers.view` user can read all applications and CVs without `applications.view`**
- Account: scratch user with careers.view only.
- Actual: the UI and `GET /api/job-applications` return email, mobile, motivation and working CV links, while `/api/admin/applications` correctly answers 403. Status, delete and Add Job controls are shown although writes are refused.
- Evidence: E/careersonly_apps.png. Source: `careers/careers.controller.ts` (legacy routes), `lib/careers-api.ts`.

**ADM-07. A user with no permissions sees lead names and counts**
- Account: limited user. The dashboard and `GET /api/dashboard/stats` show recent inquiry names, job titles applied for, and totals.
- Evidence: E/limited_dashboard.png. Source: `apps/api/src/dashboard/dashboard.controller.ts` (`@Protected()` only).

**ADM-08. CV downloads are not logged**
- The UI uses 15-minute links that need no sign-in (contract: 5 minutes, audited). Downloading wrote no `cv.download` audit row.
- The audited route `/api/admin/applications/:id/resume` redirects to `…/resume/file`, which is 404.
- Expected: 002 US6 scenario 3. Source: `careers/services/create-job-application.service.ts` (`issueSignedResumeUrl`), `get-all-job-applications.service.ts`.

**ADM-09. The Applications screen is missing most of FR-041**
- It shows only name, email, job, status and CV. There is no mobile, LinkedIn, motivation, consent, notes, assignment, filter, search or CSV export.
- Pending can jump straight to Hired, which the new admin API rejects.
- Evidence: E/applications.png. Source: `features/careers/components/applications-list.tsx`.

**ADM-10. Inquiries cannot be assigned to a staff member** (FR-041). The API supports it but the UI has no control; there are also no service or date filters. Source: `features/leads/components/lead-row.tsx`.

**ADM-11. Typing in Inquiries search hits the rate limit**
- One request per keystroke; typing two email addresses gave 11 responses of 429 and "ThrottlerException: Too Many Requests" in place of the list.
- Evidence: E/leads_429.png. Source: `features/leads/index.tsx` (no debounce).

**ADM-12. The emailed password-reset link is broken for most codes**
- `/reset-password?email=…&otp=123456` becomes `otp=` with "Invalid or missing reset link". Only codes starting with 0 work. The typed-code path works.
- Evidence: E/reset_link_broken.png. Source: `routes/(auth)/reset-password.tsx` (`z.string()` receives a number).

**ADM-13. The sign-in page has no "Forgot password?" link**, although `/forgot-password` exists. Evidence: E/signin_wrong.png. Source: `features/auth/user-auth-form.tsx`.

**ADM-14. Unsaved work is lost silently**
- Switching tabs (Services/Listing page, Content/SEO), clicking another item's Edit, using the sidebar or reloading discards it.
- Escape or a click outside closes the article or job dialog and discards the whole draft.
- Source: `components/cms/form/ResourceManager.tsx`, `SectionEditor.tsx`, the news and job action dialogs.

**ADM-15. Articles and jobs have no Preview button** (FR-042). The row menu is only Edit and Delete. Source: news and jobs row actions.

**ADM-16. Content the model supports cannot be edited**
- Articles: tags, related sectors, related services, News/Event tag (the list's Tag column and filter are empty).
- Jobs: benefits.
- Offices: the new latitude/longitude have no fields. They survive an admin save, but staff cannot set or correct them.
- Expected: FR-011, FR-013, SC-001. Evidence: E/office_form.png.

**ADM-17. General Info and Social Media settings have no effect on the website.** A changed phone, email and LinkedIn never appeared; the real values are under Site Content > Header & footer. Source: `features/settings/general`, `social`.

**ADM-18. Deleted names stay reserved, with no restore**
- Re-creating a deleted category, sector or department slug returns 500 "Internal server error" (the client sends the POST 4 times).
- A deleted service slug stays "already in use".
- A deleted user's email can never be added again; the screen says only "Failed to create user".
- Source: the create services, `lib/api.ts` (retries POSTs), `features/users/hooks/use-users.ts`.

**ADM-19. Duplicate slugs and hidden server errors on articles and jobs**
- Creating with an existing slug succeeds as `slug_1`.
- For a job, that slug then fails validation, so the job cannot be saved until renamed (E/job_suffix_blocked.png).
- Server refusals show only "Failed to create/update …" with nothing on the field. User creation and the Account page ("Request failed with status code 400") do the same.

Also major:
- **ADM-20. Email delivery failures are invisible.** 18 emails sat pending with errors, and no screen calls the outbox list or retry (002 edge case). The unsent mail itself is expected here (no mail server). Source: `lib/leads-api.ts` (unused functions).
- **ADM-21. The estimator accepts nonsense prices.** A negative base fee, a zero factor and unordered revenue bands save; the public estimate then read "500 to 500 SAR". Restored. Source: `features/estimator/fields.ts`, `EstimatorConfigSchema`.

(That makes 16 major in total, not 14.)

## Minor
- **ADM-22** Jobs accept minimum experience above maximum ("10-2 Years"), a past closing date on a published job, and an empty bullet.
- **ADM-23** A 400-character article title gives a 500 and a generic error. A 400-character SEO title saves and appears publicly. A fake `.png` gives 500 "Failed to upload image".
- **ADM-24** Deleting an office used by a job succeeds (contract says 409). A deleted author still shows publicly on their article.
- **ADM-25** `javascript:` is accepted in header links and office map link. The website drops it, leaving a dead `#` menu item with no error. Redirect targets accept it too, as the path `/javascript:…`.
- **ADM-26** A FAQ set to "One service page" with no service saves and belongs to no page.
- **ADM-27** A future-dated article still says "Published" (no "Scheduled"). The date is stored as midnight UTC, which is 03:00 Riyadh (`publish-date-input.tsx`).
- **ADM-28** Article and job lists show only the English title, or the slug if there is none. No "English missing" badge anywhere (B7). Reordering is by number only, no drag.
- **ADM-29** Permission changes do not reach a signed-in user's menu or route guards until they sign in again (E/ none; `routes/_authenticated/route.tsx`).
- **ADM-30** Double-click on "Save permissions" saves twice, and the next "Edit permissions" click does nothing (E/perm_after_dblclick.png). Double-click also adds two identical inquiry notes and sends two article updates.
- **ADM-31** When a session ends during a save, the user lands on sign-in with no message, no return address, and the typed text is gone.
- **ADM-32** `can-reset-password` answers 404 for unknown emails and 201 for known ones, so accounts can be listed. The UI shows "Request failed with status code 404".
- **ADM-33** Phone and tablet: Redirects has no header, so there is no menu button at 390 and "Add Redirect" is cut off at 390/768 (E/redirects_390.png). Site Content tabs spill over the Add button at 390/768 (E/w390_site_content.png). Careers tabs overflow by 40px at 390.
- **ADM-34** A long unbroken word in a message stretches Inquiries sideways by about 8,000–9,000px at every width (E/sweep_leads.png; `lead-row.tsx`, needs word breaking).
- **ADM-35** Inquiry search for `0501112224` or `0551234567` finds nothing, while `501112224` and `+966551234567` match.
- **ADM-36** Dashboard: quick cards ignore Enter; "Pending Applications" opens the job postings tab; applications are all labelled "Applicant"; the estimator chart bars are black and almost invisible in dark mode (E/dark_chart.png).
- **ADM-37** axe: unnamed buttons (Redirects, Applications, Users, News), invalid `aria-controls` (Settings, article dialog), contrast failures on many light-mode screens. Every page is titled "Admin Panel".

## Cosmetic
- **ADM-38** Unknown URLs show a bare "Not Found". The starter page `/sign-in-2` ("Shadcn Admin", dead GitHub/Facebook buttons) is still reachable.
- **ADM-39** Duplicate-slug errors appear only in the summary box, not on the field. A rating of 3.5 says "expected int, received number".
- **ADM-40** "Delete" is offered on your own user row. An Arabic full name produces username `@__2252`. CV downloads are named with a UUID prefix.
- **ADM-41** Site SEO & Tracking logs a 404 for `/api/common/seo-global` on a fresh database. The rich text editor stays white in dark mode. Redirect delete uses the browser's confirm box, and the import dialog reopens with old errors.

## Notes on the round 1 fixes
- **Mobile without 0:** still stored without +966, even from the public contact form (`501112224`). `normalizeSaudiMobile` in `leads.service.ts` only handles `05…`.
- **Arabic CV names:** still garbled in the database, on disk and in the applications CSV.
- **Request language:** fixed; the English web form stored `en`.
- **New validation error shape:** admin content forms still show field errors correctly.
- **WhatsApp link:** built correctly (`wa.me/966555346560`).
- **Seeded offices:** latitude/longitude are empty.

## Passed
- Sign in, wrong password, inactive account, sign out, protected routes, external `redirect=` blocked, silent token refresh not re-run on this build.
- All guarded routes give 403 to the limited user, and the API refused them apart from the dashboard stats and public endpoints. Leads view-only writes and export are refused.
- Dashboard counts match the database.
- Unchanged saves of all page sections kept content (only expected key migration on notifications and spam).
- Required-field, length, slug and duplicate checks in the list editors; delete confirmations; "in use" refusal for category, department and service.
- Slug rename creates a redirect. Revalidation reaches the site.
- Rich text is sanitised (script, handlers, iframe, `javascript:`); Arabic editor is right-to-left; text is kept across language tabs.
- Upload type and 5MB checks; SVG is served sandboxed.
- Inquiry status, notes, filters; CSV has a BOM and neutralises formulas; personal-data export.
- Redirect validation for empty, self, duplicate and loops; CSV import and export.
- API down during a section save shows "Could not save" and keeps the typed text.
- No sideways overflow at 390–1920 on other screens tested; dark mode, RTL layout toggle, command menu and skip link work.

## Not tested, and why
- Real email delivery (welcome, reset, test send): no mail server.
- S3 storage, Turnstile, real tracking IDs: not configured.
- A scheduled item going live when its time arrives: only the hidden state was checked.
- Paging past page one for inquiries and applications: too little data.
- PDF upload buttons, drag-and-drop, editor image upload, table bulk actions, screen reader.
- Monitoring pages were only loaded and read.
- The admin has no Arabic interface, so only the direction toggle and Arabic inputs were checked.
- Test setup effects, not defects: I restarted the API often to reset rate limits.
