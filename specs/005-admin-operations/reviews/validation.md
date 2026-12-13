# 005 Admin Operations: validation (T113)

**Date**: 2026-12-13. **Code**: `4bbe45b` in a fresh worktree (`pnpm install --frozen-lockfile`), plus the test-only
fixes to specs 05, 15, 18 and 22 found during this run (committed with this file). No application code changed.
**Machine**: Windows 11, local MySQL, Chrome. Feature 006 (roles) is covered by the same run.

## Automated gates

| Gate | Result |
|---|---|
| Build | 5/5 |
| Type check | 4/4 |
| Lint | 6/6 (warnings only) |
| Unit: api, admin, web, shared, design-system | 1109, 233, 208, 137, 1017 passed |
| API e2e | 576 passed, 3 skipped (the opt-in volume suite) |
| API e2e volume (`AUDIT_VOLUME=1`, 1,000,000 events) | 3 passed: actor + date range 29 ms, item history 1 ms, page 21 22 ms |
| Playwright admin and cross-app (`00`-`22`) | every test passed, see "How the browser tests were run" |
| Playwright `web/`, `seo/`, `consent/` | 87 + 24 + 4 passed, 10 skipped |

### How the API tests were run

The suite normally starts with `prisma migrate reset`. This run used a new, empty database that had the migrations
applied with `prisma migrate deploy`, and a copy of the Jest config without that reset step. No existing database was
erased.

### How the browser tests were run

One spec file at a time against a new content-seeded database, not as one suite:

- Chrome sometimes hangs while closing on this machine. Files hit by it (05, 13, 16, 19, 21, 22, `web/`) were rerun,
  or their remaining tests run separately. In `web/` all 96 tests had run before the hang.
- Public forms are rate limited, so the API was restarted between repeat runs.
- Specs 11, 15, 18 and 19 used a second, limited account.

## Quickstart scenarios

"Covered" means an automated test asserts it. Nobody walked the scenarios by hand, and they were not each repeated in
both languages.

| Scenario | Covered by | Not checked |
|---|---|---|
| Q1 Audit log | API `admin-audit*` (coverage, fail-closed, volume), browser 15 | A manual walk as users A and B through every listed action |
| Q2 Reordering | API `admin-reorder` (including conflicts), browser 16 | New order compared on the public pages (16 only checks the page renders) |
| Q3 Preview | API `preview`, `preview-drafts` (including expired links), browser 17 | Waiting 30 real minutes for a link to expire |
| Q4 System controls | API `admin-system`, browser 19 | A direct database change followed by Refresh, and Refresh with the web app stopped |
| Q5 Leads | API `admin-lead-workflow` (200 leads under 5 s), `admin-leads`, browser 13 | Opening the WhatsApp and e-mail links in the real applications |
| Q6 Applications | API `admin-application-review`, `resume-download`, browser 05 | Inline viewing with the S3 storage driver (local only) |
| Q7 Media library | API `admin-media`, browser 20 | Backfill against production images |
| Q8 Saved versions | API `admin-revisions`, browser 21 | |
| Q9 Arabic admin | Browser 22, API `auth-language`, admin lint | Deleting a key to see the type check fail; a reader's review of the Arabic wording and number formats |
| Q10 Regression | All suites above | Figma parity spot checks; `design-system/reference-home` (needs a separate dev server) |

## Fixed during Phase 12

- Admin: the sidebar logo link's accessible name now includes its visible text; FAQ rows name their page instead of a
  stored code; footer and testimonial choices have labels in both languages (all in `4bbe45b`).
- Tests: the rest of the failures were unseeded test data, specs behind the screens, and timing in the specs.

## The "Not checked" items, followed up (2026-12-13)

Run on new local databases, with a real Chrome browser for the public pages.

| Scenario | Result |
|---|---|
| Q1 | **Passed.** The listed actions were performed as two users through the API (not by clicking). Each is in the log with its changed values, no applicant or lead data appears in it, the second user gets 403 and the log cannot be edited or deleted. |
| Q2 | **Passed** in Arabic and English for services, sectors, offices, client logos, credentials, testimonials and contact FAQs. A save reaches the site within seconds. |
| Q3 | **Passed.** A preview link showed the draft 90 s before its 30 minutes ended and answered 401 60 s after. |
| Q4 | **Passed.** A direct database change appeared only after Refresh; with the website stopped, Refresh reports the failure. |
| Q5 | **Not checked.** It would mean opening WhatsApp and a mail program. The link addresses are asserted by browser spec 13. |
| Q6 | **Passed against a stand-in S3 server** (no signature check): upload, 300 s signed link, PDF shown in the admin. A real bucket is untested. |
| Q7 | **Not checked.** Needs the production images. |
| Q9 | **Passed, with findings.** Deleting a key from either Arabic file fails the type check. "N/A" was untranslated and is fixed. The wording still needs a native reader. |
| Q10 | **Home, Services and Contact match their frames** at 1512 px in Arabic, on a copy of the development data (heights within 3%; differences are content). `reference-home`: 19 passed, 1 skipped, 12 screenshots not compared (stored images are Linux only). Its marquee test still expected the removed pause button and is rewritten. |

## Open findings

- FAQs saved with the "General" scope appear on no public page. The website reads only service and contact-page FAQs.
- The Arabic admin mixes digit styles: translated text with numbers uses 0-9, dates and formatted numbers use Arabic-Indic.
- The `reference-home` Linux screenshots date from 2026-12-02 and the page has changed since. They are compared only in the
  manual CI browser run (`run_e2e`), not on a pull request; regenerate them on Linux before using that run.

## Before release

1. Push `staging`, then follow `docs/DEPLOY_VPS.md` (`db:deploy`, `audit:migrate-history`, `pnpm seed`,
   `media:backfill`), after a backup.
2. Check on staging: the WhatsApp and e-mail links (Q5), the media backfill (Q7), and CV viewing if staging uses S3.
