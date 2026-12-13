# Brief: QA round 1, batch C — forms without JavaScript, estimator privacy link, and the main minor items

Repo: /mnt/e/www/aa-cpa (branch `staging`, large uncommitted working tree — leave other changes alone).
Node 22 is already on PATH (the relay starts you with it): do **not** run `source`, `nvm` or `bash -c` wrappers — headless mode refuses them. Run commands directly in the allowed forms: `pnpm --filter <pkg> test|lint|build|check-types [args]`, `pnpm exec eslint|tsc|prettier …`, `npx …`, `git status|diff|log|show …`, `ls`, `cat`, `grep`, `find`, `sed`, `head`.
**Do not commit.** Do not run the content loader or seed against the database.
Batches A (form validation, field-error mapping, language) and B (SEO, chrome, share images, service counter) are
already in the working tree — build on them, do not undo them. Read `apps/web/src/actions/result.ts` first.

Test runs on `/mnt/e` are slow: run package tests one at a time with `--maxWorkers=2` (vitest) / `--runInBand` (jest),
and do not leave background tasks waiting at the end — the run has a 30-minute limit, so finish code first, then gates.

## 2. Forms send nothing without JavaScript, or before it loads (spec requires they work)

Forms: contact (`apps/web/src/components/ContactForm.tsx` → `LeadForm` in design-system), service quote popup
(`QuoteDialogGate.tsx`), estimator quote (`EstimatorClient.tsx` / `Estimator.tsx`), job application (`ApplyForm.tsx` →
`ApplicationFormLayout`). Today they submit only through a client `onSubmit`, and the inputs have no `name`
attributes (e.g. `#contact-name`), so a plain browser submit sends nothing and the typed text is lost.

Make each a progressively enhanced form: a real `<form action={serverAction}>` (React `useActionState`) with `name` on
every field matching the action's `FormData` keys, the honeypot and `startedAt` as hidden inputs, and `method="post"`.
With JavaScript the current client validation and in-place messages stay as they are. Without JavaScript the server
action validates, and on failure the page re-renders with the typed values kept and field errors shown (same localised
messages as batch A); on success it shows the same success message. The job application must work as
`multipart/form-data`. The human check (Turnstile), when configured, cannot run without JS: keep the API's rule, and
show the visitor the localised "please enable JavaScript or contact us by phone/email" message instead of a silent
failure.

Tests: e2e (Playwright, `javaScriptEnabled: false`) for the contact form: valid submit shows success and creates a
lead; invalid submit keeps the typed values and marks the field. Unit tests for each action reading `FormData`.

## 10. The estimator's quote form has no privacy policy link

The contact form's consent line links to `/privacy`; the estimator quote form's does not. Use the same consent
component and wording (with the link, opening in the same tab) on the estimator and service-quote forms.

## m1. The menu doesn't mark the current page

`packages/design-system/src/layout/Header/Header.tsx:54` sets `aria-current="page"` when `item.active`, but the web
layout never sets `active`. Mark the item whose href matches the current path (a section's sub-pages too: an article
marks "Articles", a job marks "Careers"), desktop and mobile menus, with the Figma active style if the header frame has
one, otherwise the existing hover colour plus `aria-current`. Test in Header/MobileNav tests and one web test.

## m2. The cookie banner covers main buttons at some screen sizes

Check the banner at 390, 768, 1024 and 1440 wide, Arabic and English, on the homepage and contact page. It must not
hide the hero buttons or a form's submit button: reserve space for it (padding at the bottom of the page while it is
open) or make it compact on small screens. Screenshot before and after into `docs/qa/shots/m2-*.png`.

## m3. Four of the eight sector links lead to an empty list

Sector links go to `/articles?sector=<slug>`, and four sectors have no articles. Only link a sector to the article list
when it has articles; otherwise link to the sector's own section on `/sectors` (anchor) or render it without a link —
choose what matches the Figma sectors frame (`547:4555`) and say which in the report. List the sectors with no articles
(content gap for the client).

## m4. Estimator: 12.5 → 125, and the Arabic price range reads high to low

`Estimator.tsx` now refuses decimals (check it shows the "invalid" message rather than silently changing the number,
and that pasting "12.5" or "١٢٫٥" behaves the same). Fix the Arabic range so it reads low to high in reading order
(e.g. "من ١٠٬٠٠٠ إلى ٢٠٬٠٠٠ ر.س" or a range with correct bidi isolation), wherever the range is shown: the estimator
result, the quote form summary, the staff and visitor emails (`apps/api/public/templates/lead-*.hbs`). Test both
languages.

## m5. Arabic CV file names are saved garbled

Multer/busboy decodes the multipart filename as latin1, so `السيرة.pdf` is stored as mojibake
(`create-job-application.service.ts:180` `resume.originalname`). Decode it as UTF-8 (`Buffer.from(name, 'latin1')
.toString('utf8')` when that round-trips cleanly, or busboy's `defParamCharset: 'utf8'` on the multer setup) for
every upload path that keeps the original name (`resource.service.ts` too). Test with an Arabic filename in the
job-apply e2e test.

## Gates (paste the summary lines in your report)

- `pnpm --filter @repo/api test`, `pnpm --filter @repo/web test`, `pnpm --filter @repo/design-system test`,
  `pnpm --filter @repo/shared test`
- `pnpm -w turbo run check-types lint`
- `pnpm --filter @repo/api build && pnpm --filter @repo/web build`

## Report

Each file changed with one line on why; gate results; content gaps for the client; anything not done. Do not commit.
