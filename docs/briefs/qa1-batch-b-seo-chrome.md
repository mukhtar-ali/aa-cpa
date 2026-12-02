# Brief: QA round 1, batch B — share images, titles, location data, WhatsApp, FAQs button, app icon, service counter

Repo: /mnt/e/www/aa-cpa (branch `staging`, large uncommitted working tree — leave other changes alone).
Before any node/pnpm command: `source ~/.nvm/nvm.sh && nvm use 22`.
**Do not commit.** Do **not** run the content loader or seed against the database; change the files only — Claude backs
up the database and runs the loader after review. Do not touch the form files changed in batch A (`apps/web/src/actions/**`,
form components, `lang.middleware.ts`, `zod-validation.pipe.ts`, `packages/shared/src/validations/common.schema.ts`).

## 5. Share images for articles and job pages return 500

Repro: `GET http://localhost:3001/api/og?type=article&key=weekly-compliance-reporting&lang=ar` → 500, while
`type=page&key=home` → 200. Same for `type=job` (job pages). Code: `apps/api/src/og/`. Find the cause, fix it, and make
every type the web asks for (`apps/web/src/lib/seo/og.ts` callers: page, service, article, job, sector …) return a PNG,
falling back to the page image instead of a 500 when an item is missing or has no image. Tests: one per type in
`og.controller.spec.ts` / `og.service.spec.ts`, including a missing key.

## 6. Page titles say "CPA Firm" / "محاسبون قانونيون"; contact description lists Jeddah

Live now: About = "About Us | CPA Firm", Contact = "اتصل بنا | محاسبون قانونيون" / "Contact Us | CPA Firm", and the contact
description "تواصل مع مكاتبنا في الرياض وجدة والخبر" / "Riyadh, Jeddah, and Khobar". The firm's offices are Riyadh, Khobar
and Qassim, and its name is "عبدالرحمن الشبيبشيري للاستشارات المهنية" / "Abdulrahman Al-Shabibshiri Professional Consulting"
(as on the homepage and in `apps/api/scripts/figma-content/content.mjs`).

Fix: in `apps/api/scripts/figma-content/content.mjs` (and the matching `apps/api/prisma/seed-content/*.ts`), give every
page's SEO record a proper title and description in both languages with the firm name, offices Riyadh / Khobar / Qassim.
Also find where the " | CPA Firm" suffix comes from (seed `reference.ts`/`pages.ts`, a site-settings default, or the web's
title template) and replace it with the firm name. Add a check to the loader (like its "[اختبار]" check) that fails if any
title or description still contains "CPA Firm", "محاسبون قانونيون" or "Jeddah"/"جدة".

## 7. Search-engine location data uses map pin positions as coordinates

`apps/web/src/lib/seo/json-ld/organization.ts:89-92` writes `office.coordinates.x/y` (the pin's position on the map
drawing) as `latitude`/`longitude`. Fix: add real `latitude`/`longitude` fields to the office data (shared type, API,
content) and use only those; omit `geo` when they are absent. Do not invent coordinates — leave them empty in content and
list them in your report as data the client must supply. Test: JSON-LD has no `geo` when lat/long are missing and never
uses `coordinates`.

## 8. The floating WhatsApp button never appears

`apps/web/app/[lang]/layout.tsx:225` renders it only when `chrome.whatsapp.href` exists, but the content gives the
WhatsApp contact as a phone number with no link (`content.mjs:309`). Fix where the chrome data is built (API or web
mapper): when a WhatsApp channel has a number and no link, build `https://wa.me/<digits in international form, 966…>`.
Test the mapper for `0551234567`, `+966 55 123 4567` and an explicit link (kept as is).

## 9. "FAQs" button does nothing on 4 of 5 service pages

`apps/web/app/[lang]/services/[slug]/page.tsx`: the FAQ section only renders when the service has FAQs (only one does),
but the button linking to `#faq` is always shown. Fix: show the button only when there are FAQs. List in your report which
services have none (content gap for the client). Test: no FAQs → no button; with FAQs → button targets an element that
exists.

## 11. Browser tab icon and web app name are still the starter template's

`apps/web/public/images/favicon/site.webmanifest` says "Starter". Set `name` / `short_name` to the firm's name
(short: "الشبيبشيري"), theme/background colours from the design tokens, and replace the favicon set with the firm's mark
from the logo already used in the header (export the needed sizes: favicon.ico, 16, 32, 180 apple-touch, 192, 512). Check
the `<link rel="icon">`/manifest references in the web layout point at them.

## Service counter — match Figma `448:41848`

Decision by the owner: put the counter under the list exactly as Figma shows. In
`packages/design-system/src/sections/ServiceStack/ServiceStack.tsx` (lines 53–57) remove the sticky wrapper
`sticky bottom-6 -my-2 self-center rounded-pill bg-bg-page px-4 py-2`; render the `SlideCounter` centred (`self-center`)
under the list with the existing `gap-10`. Figma: "01 / 05" next to a 248px track with a 68px fill, 39px below the last
card, no background, not sticky. Update the doc comment (lines 16–18). Keep the scroll counting and the no-counter case
for a single service. Add a unit test that the counter comes after the list and is not sticky. Revisit the comment in
`packages/design-system/src/layout/Section/Section.test.tsx` (~line 105) that justifies `clip` "so a sticky child (the
service counter) keeps working" — keep `clip` but correct the reason.

Also add a line to `docs/content/figma-content-report.md`: the testimonial stays hidden until the estimator is approved
(owner's decision, no Figma design for it alone); and correct its claim that the menu marks the current page (it does not
yet).

## Gates (all must pass; paste the summary lines in your report)

- `pnpm --filter @repo/api test`, `pnpm --filter @repo/web test`, `pnpm --filter @repo/design-system test`,
  `pnpm --filter @repo/shared test`
- `pnpm -w turbo run check-types lint`
- `pnpm --filter @repo/api build && pnpm --filter @repo/web build`

## Report

Each file changed with one line on why; gate results; the content the client must supply (coordinates, FAQs for which
services); anything you could not do. Do not commit.
