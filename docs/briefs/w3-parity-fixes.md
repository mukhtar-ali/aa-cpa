# Brief W3: parity fixes (hero line break, job breadcrumb, two dev-only issues)

Repo: /mnt/e/www/aa-cpa (branch `staging`). Batch W2 may have left uncommitted work in `packages/shared` and
`apps/api`. Do not touch or revert it.
Node 22 is already on PATH (the relay starts you with it). Do **not** run `source`, `nvm` or `bash -c` wrappers;
headless mode refuses them. Use only these command forms: `pnpm --filter <pkg> test|lint|check-types [args]`,
`pnpm exec eslint|tsc|prettier …`, `npx …`, `git status|diff|log|show …`, `ls`, `cat`, `grep`, `find`, `sed`, `head`.
**Do not commit.** Do not start servers. Do not run e2e tests.

Area: UI. Only `packages/design-system/**` and `apps/web/**`. Source: `specs/003-public-site-pages/reviews/parity.md`.

Time limit 30 minutes. Write the code first, then run the gates at the end.

## 1. Home hero paragraph leaves one word on its last line (parity H1)

`packages/design-system/src/sections/HomeHero/HomeHero.tsx:49`: the intro `<Text size="lg" …>`. Add `text-pretty`
to its className so the browser balances the last lines. Do not change the column span or the grid. Test: the
paragraph has the class.

## 2. Job breadcrumb middle item (parity J1)

`apps/web/app/[lang]/careers/[slug]/page.tsx:63` uses `t.backToJobs` ("الوظائف الشاغرة"), the label of the "back to
jobs" button. The Figma frame `514:3194` shows "الوظائف".
- Add `careers.breadcrumb` to `apps/web/dictionaries/labels/ar.json` ("الوظائف") and `en.json` ("Careers").
- Use it for the breadcrumb.
- Keep `backToJobs` for the button at line ~169.
- If the labels type is generated or checked by a test, update it.
- Test: the breadcrumb renders the new label and the button keeps the old one. Extend an existing careers page test
  if there is one; otherwise this test is optional.

## 3. Hydration warning on the application form (parity D1)

`packages/design-system/src/sections/ApplicationFormLayout/ApplicationFormLayout.tsx:230` has `method="post"`. When
`action` is a server action, React renders `method="POST"` on the server, and the dev console reports an attribute
mismatch. Write `method="POST"`. Update any test that asserts the lowercase value.

## 4. `RouteFocus` focuses `<main>` on first load in dev (parity D2)

`apps/web/src/components/chrome/RouteFocus.tsx` skips the first effect run with a `first` ref. React StrictMode in dev
runs the effect twice, so the second run moves focus to `<main>` on initial load, and the focus ring shows under the
header. Production is not affected. Fix: keep the previous pathname in a ref, and focus only when the pathname
differs from the one already handled (the initial pathname counts as handled). Test (vitest, jsdom, React Testing
Library, whatever the web tests already use):
- no focus on mount, also when rendered under `<React.StrictMode>`;
- focus moves to `#main` after the pathname changes (mock `usePathname`).

## Gates (foreground, in order; paste the summary lines)

1. `pnpm --filter @repo/web test -- --maxWorkers=2`
2. `pnpm --filter @repo/web check-types` and `pnpm --filter @repo/design-system check-types`
3. `pnpm --filter @repo/design-system test -- src/sections/HomeHero src/sections/ApplicationFormLayout` (if vitest
   workers time out on `/mnt/e`, say so; the reviewer reruns it on Windows)
4. `pnpm exec eslint` on the changed files only

## Report

List each changed file with one line on why, then the gate results (including any not run) and anything not done.
Do not commit.
