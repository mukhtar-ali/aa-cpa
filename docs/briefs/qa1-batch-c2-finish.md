# Brief: finish QA round 1 batch C — one type error and the missing "after" screenshots

Repo: /mnt/e/www/aa-cpa (branch `staging`). Node 22 is already on PATH: do **not** run `source`, `nvm` or `bash -c`.
Allowed command forms: `pnpm --filter <pkg> test|lint|build|check-types [args]`, `npx …`, `git status|diff …`, `ls`,
`cat`, `grep`, `find`, `sed`, `head`. **Do not commit.** Touch only the files named here (plus the screenshots).

1. `pnpm --filter @repo/web check-types` fails: `apps/web/src/actions/apply-core.ts` lines 90–96, `'parsed.data' is
   possibly 'undefined'` (8 errors). The early return at ~line 84 does not cover `!parsed.success`. Add it to that
   condition (if parsing failed but no field message was produced, return `{ ok: false, error: 'invalid', fieldErrors }`
   rather than reading `parsed.data`). Add one case to `apps/web/src/actions/apply.test.ts` for that path.

2. Item m2 (cookie banner) has only `docs/qa/shots/m2-before-*.png`. Take the matching `m2-after-*.png` set (home and
   contact, ar and en, 390/768/1024/1440) with the banner open, using the same script you used for "before" against
   the current build, and confirm in the report that the hero buttons and the form submit button are visible in each.

Gates, in this order, nothing in the background: `pnpm --filter @repo/web check-types`,
`pnpm --filter @repo/web test -- --maxWorkers=2 src/actions`. Report the two summary lines. Do not run other suites.
