# Brief W4: admin quick wins (fonts, brand, labels, leftovers, status badges)

Repo: /mnt/e/www/aa-cpa (branch `staging`). Do not touch or revert anything outside the files this brief names.
Node 22 is already on PATH (the relay starts you with it). Do **not** run `source`, `nvm` or `bash -c` wrappers;
headless mode refuses them. Use only these command forms: `pnpm --filter <pkg> test|lint|check-types|build [args]`,
`pnpm exec eslint|tsc|prettier …`, `npx …`, `git status|diff|log|show …`, `ls`, `cat`, `grep`, `find`, `sed`, `head`,
`cp`, `mkdir`.
**Do not commit.** Do not start servers (ports 3000–3002 belong to the owner's dev stack). Do not run e2e tests.
Do not add npm dependencies.

Area: admin. Only `apps/admin/**`. Source: `docs/reviews/admin-consistency-2026-12-10.md` (findings 1, 2, 4 partly,
5, 7 partly). The firm's English name is **AlShubayshiri** (owner decision 2026-12-10).

Time limit 30 minutes. Write the code first, then run the gates at the end.

## 1. Self-hosted Almarai, real fallback (finding 1)

The admin loads Inter and Manrope from Google Fonts (`apps/admin/index.html:14-19`), and
`apps/admin/src/styles/theme.css:65-66` ends both stacks with the quoted `'sans-serif'`, a font *name*, so without
Google the UI falls back to Times New Roman. Use the brand font instead, self-hosted, as the public site does.

- `mkdir -p apps/admin/src/assets/fonts` and copy these six files there from `packages/design-system/assets/fonts/`:
  `almarai-latin-300.woff2`, `almarai-latin-400.woff2`, `almarai-latin-700.woff2`, `almarai-arabic-300.woff2`,
  `almarai-arabic-400.woff2`, `almarai-arabic-700.woff2`. (Copy, do not import across packages: the admin does not
  depend on the design system.)
- Add `@font-face` rules for family `Almarai` in the admin's global CSS (the file that imports `theme.css`, or
  `theme.css` itself), weights 300/400/700, `font-display: swap`, `url('../assets/fonts/…') format('woff2')` (adjust
  the relative path to where the CSS lives). Give the latin and arabic files `unicode-range`s so each loads only when
  needed: latin `U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+2000-206F, U+2074, U+20AC,
  U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD`; arabic `U+0600-06FF, U+0750-077F, U+0870-088E, U+0890-0891,
  U+0898-08E1, U+08E3-08FF, U+200C-200E, U+2010-2011, U+204F, U+2E41, U+FB50-FDFF, U+FE70-FE74, U+FE76-FEFC`.
- In `@theme inline`: replace `--font-inter` and `--font-manrope` with
  `--font-almarai: 'Almarai', system-ui, sans-serif;` (no quotes around `system-ui` or `sans-serif`).
- `apps/admin/src/config/fonts.ts`: `export const fonts = ['almarai', 'system'] as const`. Fix the comment block
  (it mentions Google Fonts and `index.html`; say fonts are self-hosted in `src/assets/fonts`). Make sure `font-system`
  still resolves (check how the font provider applies `font-${font}`; if `system` has no matching theme variable, add
  `--font-system: system-ui, sans-serif;`). A previously saved `inter` or `manrope` choice must fall back to
  `almarai` (the provider already falls back to `fonts[0]` for unknown values; keep it that way).
- `apps/admin/src/features/settings/appearance/appearance-form.tsx`: the font options follow `fonts`; update labels
  or tests that name Inter/Manrope.
- `apps/admin/index.html`: remove the two `preconnect` links and the Google Fonts stylesheet.
- Tests: a test that `fonts` is `['almarai', 'system']` and the provider falls back to `almarai` for `'inter'`;
  update any test that expects Inter/Manrope.

## 2. Brand colours (finding 2)

`apps/admin/src/styles/theme.css` (light `:root` and `.dark`):

| Token | Light (`:root`) | Dark (`.dark`) |
|---|---|---|
| `--primary` (line 10 / 45) | `#228664` | `#3fb68b` |
| `--primary-foreground` (line 11 / 46) | `#ffffff` | `#0b1f17` |
| `--ring` (line 21 / 56) | `#228664` | `#3fb68b` |

`#228664` is the design system's `--color-action-primary` (white text on it is 4.51:1). In dark mode the button text
is dark (`#0b1f17` on `#3fb68b`, about 6.6:1). Leave every other token alone. Update the comment on line 1 (it says
the orange primary is "ours"): the primary and ring are the AA-CPA brand green. The charts keep their colours.

## 3. Firm branding instead of "Admin Panel" (finding 2)

- `mkdir -p apps/admin/src/assets/brand` and copy from `packages/design-system/assets/brand/`: `logo-en-on-light.svg`,
  `logo-en-on-dark.svg`, `mark-on-light.svg`, `mark-on-dark.svg`.
- `apps/admin/src/features/auth/auth-layout.tsx`: replace the `Admin Panel` heading with an `<h1>` holding the
  English logo: `<img src={logoOnLight} alt="Abdulrahman AlShubayshiri Professional Consulting" width={273}
  height={60} />` shown in light mode, and the `on-dark` file in dark mode (two `<img>`s with `dark:hidden` /
  `hidden dark:block`; the hidden one gets `alt=""` and `aria-hidden`, so the heading has one name). Below it a muted
  line `Content management`.
- `apps/admin/src/components/layout/app-title.tsx:28-29`: show the mark (24 px, `mark-on-light.svg`, the `on-dark`
  one in dark mode, `alt=""`) before the text; first line `AlShubayshiri`, second line `Content management`. Keep
  the link and the collapsed-sidebar behaviour working (when the sidebar is collapsed to icons, only the mark shows).
- `apps/admin/src/hooks/use-page-title.ts:3`: `const SITE = 'AlShubayshiri Admin'`. Update
  `use-page-title.spec.ts` and its comment.
- Any other visible "Admin Panel" string in `apps/admin/src` (`grep -rn "Admin Panel" apps/admin/src`) follows the
  same rule; the sign-in card's "access the admin panel" sentence may stay as a sentence.

## 4. Starter leftovers (finding 2)

- `apps/admin/src/features/monitoring/components/analytics-dashboard.tsx:282-293`: remove the block that shows the
  developer code sample (`import { trackEvent, trackFeature } …`, `trackFeature('premium_dashboard', …)`) to staff,
  with its heading/card. If the card only explains how to add tracking, remove the whole card.
- `apps/admin/src/components/layout/data/sidebar-data.ts:38-46`: replace the starter user/team placeholders
  (`/avatars/shadcn.jpg`, `NestJS + ShadcnUI`) with AA-CPA values (team name `AlShubayshiri`, plan
  `Content management`, avatar empty so the fallback initials show) — or remove them if nothing reads them (check
  with grep).
- `apps/admin/src/assets/logo.tsx` (titled `Shadcn-Admin`): delete it if nothing imports it
  (`grep -rn "assets/logo" apps/admin/src`); otherwise retitle it.
- `apps/admin/src/features/auth/sign-in/components/`: delete it if nothing imports from it; otherwise leave it and
  say so in the report.

## 5. Icon-only buttons without a name (accessibility)

Give each of these `<Button size="icon">` an `aria-label` that names the action and, where there is one, the item:

- `apps/admin/src/features/redirects/index.tsx:286` (`Edit redirect ${item.fromPath}`) and `:297`
  (`Delete redirect ${item.fromPath}`)
- `apps/admin/src/features/careers/components/jobs-action-dialog.tsx:503` and `:552` (read the code for the action)
- `apps/admin/src/components/password-input.tsx:30` (`Show password` / `Hide password`, following the state)
- `apps/admin/src/components/ui/calendar.tsx:186` (read the code; if it is a shadcn primitive whose label comes from
  react-day-picker, leave it and say so)

Test: the Redirects row buttons are found by `getByRole('button', { name: /edit redirect/i })` (extend an existing
redirects test if there is one; otherwise one small render test).

## 6. Status badges use the shared helper (finding 5)

`apps/admin/src/components/cms/form/ResourceManager.tsx:162-164` renders `Published` with `variant="default"` (the
primary colour) and never says `Scheduled`. Use `publicationStatus(item)`, `publicationLabel` and `statusVariant`
from `apps/admin/src/lib/publication.ts`, as News and Careers do. The item may have `publishedAt`; pass it through.
Test: a published item with a future `publishedAt` shows `Scheduled`; a published one shows `Published` with the
success variant; a draft shows `Draft`.

## 7. Auth microcopy (finding 7, last bullet)

`/forgot-password`: heading `Forgot password` (sentence case, as `Sign in`) and the email placeholder
`admin@example.com` (as on sign-in). Update tests that assert the old text.

## Gates (foreground, in order; paste the summary lines)

1. `pnpm --filter @repo/admin test`
2. `pnpm --filter @repo/admin check-types`
3. `pnpm --filter @repo/admin build` (confirms the fonts and SVGs resolve; check the output lists the `.woff2` files)
4. `pnpm exec eslint` on the changed files only
5. `grep -rn "fonts.googleapis\|'sans-serif'\|Admin Panel\|Shadcn\|premium_dashboard" apps/admin/src apps/admin/index.html`
   — expect no hits except tests that assert the absence, and the sign-in sentence if kept

## Report

List each changed, added or deleted file with one line on why, then the gate results (including any not run) and
anything not done or left on purpose. Do not commit.
