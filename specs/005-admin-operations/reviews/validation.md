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

## Before release

1. Push `staging`, then follow `docs/DEPLOY_VPS.md` (`db:deploy`, `audit:migrate-history`, `pnpm seed`,
   `media:backfill`), after a backup.
2. Check on staging what is listed under "Not checked", at least S3 CV viewing if staging uses S3, and the public
   page order.
