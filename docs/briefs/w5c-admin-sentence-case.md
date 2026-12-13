# Brief W5c: sentence case for the remaining in-page admin labels

Repo: /mnt/e/www/aa-cpa (branch `staging`). W4 (35aec45), W5a (bfea7e6) and W5b (8db7f79) are committed; do not redo
or revert them. Leave `CLAUDE.md` alone.
Node 22 is already on PATH (the relay starts you with it). Do **not** run `source`, `nvm` or `bash -c` wrappers;
headless mode refuses them. Use only these command forms: `pnpm --filter <pkg> test|lint|check-types [args]`,
`pnpm exec eslint|tsc|prettier …`, `npx …`, `git status|diff|log|show …`, `ls`, `cat`, `grep`, `find`, `sed`, `head`.
**Do not commit.** Do not start servers. Do not run e2e tests. No build needed.

Area: `apps/admin/src/**` (not `components/ui`, which is vendored shadcn), plus label strings in `e2e/specs/**` that
assert the text you change. Source: the visual check of 2026-12-10 after W5b.

Time limit 30 minutes. At about 20 minutes stop changing text and run the gates.

## Rule

Every visible heading, card title, tab, button, filter option, field label, placeholder and empty-state title in the
admin uses **sentence case**: capital first letter, the rest lower case, except proper nouns, product names and
acronyms (`SEO`, `CSV`, `URL`, `API`, `JS`, `PDPL`, `EN`, `AR`, `Google`, `JavaScript`, `Open Graph`, `Next.js`,
`AlShubayshiri`, `Tag Manager`, `Google Analytics`). Change the text only: no layout, logic, ids, test ids, enum
values or API values. Strings sent to or compared with the API (status values, query params) stay as they are.

## Known examples (fix these, then sweep)

- Redirects (`features/redirects/**`): `Redirect Rules` → `Redirect rules`; `All Types` → `All types`;
  `All Sources` → `All sources`; any other option labels in those filters.
- Monitoring (`features/monitoring/**`, `routes/_authenticated/monitoring/**`): `Error Log` → `Error log`;
  `About Error Tracking` → `About error tracking`; `JavaScript Errors` → `JavaScript errors`; `API Errors` →
  `API errors`; `Unhandled Rejections` → `Unhandled rejections`; same for the Performance and Analytics cards.
- Dashboard (`features/dashboard/**`): `New Contact Messages` → `New contact messages`; `Pending Applications`;
  `Content to Publish`; `Content Overview`; `Content by Type`; `Pending Actions`; `Leads Overview`; `Daily Estimator
  Completions`; `Leads by Source` / `by Service` / `by Landing Page`; range buttons `7 Days` / `30 Days` / `90 Days`
  → `7 days` …
- SEO settings (`features/settings/**`, `components/page-seo-form.tsx`, `components/cms/search-snippet-preview.tsx`):
  `Select Page to Configure SEO` → `Select page to configure SEO`; `Meta Title (AR)` → `Meta title (AR)`; `Meta
  Description` → `Meta description`; `Google Search Snippet Preview` → `Google search snippet preview`; `Open Graph
  Image (Social Sharing)` → `Open Graph image (social sharing)`; `Canonical URL` stays; `Exclude from Search
  (noindex)` → `Exclude from search (noindex)`; `Theme Settings` (config drawer) → `Theme settings`; `Left to Right`
  / `Right to Left` → `Left to right` / `Right to left`.

Sweep: `grep -rnE "(>|'|\")[A-Z][a-z]+ [A-Z][a-z]+" apps/admin/src --include=*.tsx --exclude-dir=ui` and fix the
visible labels it finds. Skip code identifiers, imports, type names, proper nouns, and people's names in test
fixtures.

## Tests

- Update unit tests in `apps/admin/src/**` that assert changed text.
- `grep -rn "<old text>" e2e/specs` for every label you change; update the e2e assertion to the new text (keep its
  `exact` setting). Known: `e2e/specs/02-admin-dashboard.spec.ts:15` asserts `'New Contact Messages'` with
  `exact: true`.

## Gates (foreground, in order; paste the summary lines)

1. `pnpm --filter @repo/admin test -- --maxWorkers=2`
2. `pnpm --filter @repo/admin check-types`
3. `pnpm exec eslint` on the changed admin files only
4. The sweep grep: paste what remains and why it stays

## Report

List each changed file with the labels changed, the e2e specs updated, the gate results, and anything left on
purpose. Do not commit.
