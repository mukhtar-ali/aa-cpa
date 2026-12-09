# Brief W1: active nav link colour, upload progress bar, style-audit components

Repo: /mnt/e/www/aa-cpa (branch `staging`). Uncommitted planning docs (`docs/plans/`, `docs/STATUS.md`, `docs/briefs/`)
and untracked `apps/web/AGENTS.md`, `packages/design-system/storybook-static/` — leave them alone.
Node 22 is already on PATH (the relay starts you with it): do **not** run `source`, `nvm` or `bash -c` wrappers — headless
mode refuses them. Run commands directly in the allowed forms: `pnpm --filter <pkg> test|lint|build|check-types [args]`,
`pnpm exec eslint|tsc|prettier …`, `npx …`, `git status|diff|log|show …`, `ls`, `cat`, `grep`, `find`, `sed`, `head`.
**Do not commit.** Do not run the content loader or seed. Do not start servers on ports 3000–3002 or 3011.

Area: UI only — `packages/design-system/**` and `apps/web/**`. Do not edit `apps/api/**` or `packages/shared/**`.

**Time limit: the run stops at 30 minutes.** On `/mnt/e` the gates are slow and the last run timed out inside
`turbo check-types lint`. So: write all code first; then run only the gates listed at the end, one at a time, in the
foreground; do not wait on background tasks at the end. If you are short of time, stop after the code and the
design-system tests and say which gates you did not run — I run them on Windows.

## 1. Active nav link: colour only (owner decision)

`packages/design-system/src/layout/Header/Header.tsx:56` marks the active item with `border-b-2 border-current pb-1`.
Replace it: no underline; the active item's text takes the brand green. Use tokens, not literals:
- light header (`theme="solid"`, page background `#efecdf`): `text-text-link` (`#1e785a`, about 4.5:1 — AA for this
  16 px bold text). If you measure it below 4.5:1, use a darker green token and say which.
- hero header (`theme="hero"`, over the dark hero `#030d1a`): `text-emerald-400` (`#77c0a1`).
- Keep `aria-current="page"`, the hover opacity and the focus ring. Apply the same rule in `MobileNav` (check how it
  shows the current item today and make it match: colour only).
Tests: Header and MobileNav tests assert the active item has the colour class and no `border-b-2`, on both themes, and
non-active items are unchanged. Update stories if they show an active item.

## 2. Upload progress bar in the job application form (003 D4)

`apps/web/src/components/ApplyForm.tsx:93` calls `upload(..., () => {})`: the XHR reports progress
(`xhr.upload.onprogress`, line 60) but the percentage is thrown away, and `ApplicationFormLayout` has no place to show it.
- Design system: add an optional `uploadProgress?: number` (0–100, `undefined` = hidden) to `ApplicationFormLayout`.
  While set, show a progress bar near the submit button: a real `<progress>` or `role="progressbar"` with
  `aria-valuenow/min/max`, a visible localised label with the percentage (label text via a new `labels` field, both
  languages, e.g. "جارٍ رفع الملف… ٦٠٪" / "Uploading… 60 %" — Arabic digits follow the existing locale formatting in the
  form), track/fill in existing tokens (`bg-pine-200` track, `bg-accent-progress` fill, as the estimator's progress
  bar in `Estimator.tsx`). Respect reduced motion (no animated width transition then).
- Web: keep the percentage in state in `ApplyForm` and pass it down; clear it on success, error and timeout.
- Without JavaScript nothing changes (the native form action path has no progress).
Tests: design-system — hidden when undefined, value and label when set, both locales; web — `ApplyForm` passes the
value (mock the XHR or the `upload` function). Story with a mid-upload state.

## 3. Style audit: four library components, then the pages (003 D1)

Read `specs/003-public-site-pages/reviews/style-audit.md`. `apps/web/app/**` has 13.8 % non-layout utility classes
(colour, type, border, radius, background) against a 5 % target. Add to the design system (with tests, stories and the
stories-coverage guard entries the package requires):
1. `FigureCard` — framed photo with a dark caption (About, signatory photo): `rounded-cta bg-bg-inverse text-text-inverse`.
2. `FactList` — a `dl` of label/value facts (job page): `rounded-card bg-bg-surface-ice`, small muted labels.
3. `Notice` — the "this page is only in Arabic" notice on English article pages: `rounded-cta bg-bg-surface-ice text-body-sm`.
4. `NumberedList` — numbered rows (About commitments): `border-b border-solid border-border-subtle`, large accent numeral.
Find the current markup with `grep -rn "rounded-cta\|bg-bg-surface-ice\|border-border-subtle" apps/web/app`, move each
shape into its component with the same classes (pixel-identical result), and replace the page code. Then grep
`apps/web/app/**/*.tsx` for any other repeated non-layout classes and move what clearly belongs in the library.
Report the new percentage: count every class in `className` strings of `apps/web/app/**/*.tsx` (excluding
`reference/`); "layout" = flex, grid, gap, padding, margin, width/height, position, overflow, display, responsive
prefixes of those; everything else is non-layout. Put the counting script in `scripts/style-audit.mjs` so it can be
rerun, and update the result table in `style-audit.md`.

## Gates (run in this order, foreground; paste the summary lines)

1. `pnpm --filter @repo/design-system test --maxWorkers=2`
2. `pnpm --filter @repo/web test --maxWorkers=2`
3. `pnpm --filter @repo/design-system check-types` and `pnpm --filter @repo/web check-types`
4. `pnpm --filter @repo/design-system lint` and `pnpm --filter @repo/web lint`

Do not run the web build or turbo across the repo — I run those.

## Report

Each file changed with one line on why; the colour tokens used and measured contrast; the style-audit percentage before
and after; gate results (and any not run); anything not done. Do not commit.
