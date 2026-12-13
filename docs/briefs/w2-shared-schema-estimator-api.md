# Brief W2: articles page schema, estimator API returns blank labels

Repo: /mnt/e/www/aa-cpa (branch `staging`). Other uncommitted work may be in the tree (batch W1 in
`packages/design-system`, `apps/web`, planning docs) — do not touch or revert it.
Node 22 is already on PATH (the relay starts you with it): do **not** run `source`, `nvm` or `bash -c` wrappers — headless
mode refuses them. Run commands directly in the allowed forms: `pnpm --filter <pkg> test|lint|build|check-types [args]`,
`pnpm exec eslint|tsc|prettier …`, `npx …`, `git status|diff|log|show …`, `ls`, `cat`, `grep`, `find`, `sed`, `head`.
**Do not commit.** Do not run the content loader, seed or API e2e tests (they erase a database). Do not start servers.

Area: backend — `packages/shared/**` and `apps/api/**` only (plus the one web mapper type in item 1 if needed).

Time limit 30 minutes: code first, then the gates at the end, foreground, one at a time.

## 1. `ArticlesPageWebSchema` lacks `categories` and `pagination` (003 D7)

`packages/shared/src/validations/pages.schema.ts:305`. The API already returns both
(`apps/api/src/pages/pages.service.ts:761` and `:768`): `categories: { id, slug, name, isCaseStory? }[]` and
`pagination: { page, pageSize, total, totalPages }` (integers, `page`/`pageSize` ≥ 1, `total` ≥ 0, `totalPages` ≥ 1).
Declare them (match exactly what the service emits — read the code; optional only if the service can omit them).
While there, `featured` and `items` are `z.any()`: type them from the item shape the service emits if a schema for an
article list item already exists in `packages/shared`; otherwise leave them.
The web mapper declares its own copy of these types (`apps/web/src/mappers/articles.ts:31-33`); switch it to the
shared inferred type if that is a drop-in change, otherwise leave it and say why.
Tests: a shared schema test that parses a payload with categories and pagination and rejects a bad pagination;
API `pages.service.spec.ts` still passes.

## 2. `GET /api/estimator` returns every question title and option label as ""

`apps/api/src/estimator/estimator.service.ts:20-27` — `str()` calls `localize(val, lang)` on a bare `{ ar, en }`
value; `localize` only resolves language values inside a container (see `apps/api/src/common/localize.ts:30`), so it
returns the object, the `typeof === 'string'` check fails, and the fallback `''` is used. Seen live: all 4 questions
and all option labels are empty in both languages; the result disclaimer (line 108) falls back to the Arabic default
even for English. `PagesService.str()` (`apps/api/src/pages/pages.service.ts:41-49`) does it right by wrapping:
`localize({ value: val }, lang).value`.
Fix: share one helper instead of two copies — e.g. `localizeText(val, lang, fallback)` in `apps/api/src/common/localize.ts`,
used by both services (and any other `private str` copies you find with `grep -rn "private str(" apps/api/src`).
Tests: unit tests for the helper (`{ar,en}` in each language, plain string, missing language → fallback, empty → fallback);
an estimator service test that `getPublicConfig('en')` returns non-empty English titles and option labels, and the
estimate result's disclaimer is in the requested language.

## Gates (foreground, in order; paste the summary lines)

1. `pnpm --filter @repo/shared test` and `pnpm --filter @repo/shared check-types`
2. `pnpm --filter @repo/api test -- --runInBand src/estimator src/common src/pages`
3. `pnpm --filter @repo/api check-types` (or `pnpm --filter @repo/api exec tsc --noEmit -p tsconfig.json`) and
   `pnpm --filter @repo/api lint`
4. If item 1 touched the web mapper: `pnpm --filter @repo/web check-types`

## Report

Each file changed with one line on why; gate results (and any not run); anything not done. Do not commit.
