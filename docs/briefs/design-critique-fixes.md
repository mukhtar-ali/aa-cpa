# Brief: design critique fixes — Gap photo slot, image-safe grids, estimator fallback band

Repo: /mnt/e/www/aa-cpa (branch `staging`, working tree clean apart from this brief and a spec edit — leave those
alone; keep the `loading="lazy" decoding="async"` attributes already on the design-system images).
Node 22 is already on PATH (the relay starts you with it): do **not** run `source`, `nvm` or `bash -c` wrappers — headless
mode refuses them. Run commands directly in the allowed forms: `pnpm --filter <pkg> test|lint|build|check-types [args]`,
`pnpm exec eslint|tsc|prettier …`, `npx …`, `git status|diff|log|show …`, `ls`, `cat`, `grep`, `find`, `sed`, `head`.
**Do not commit.** Do not run the content loader or seed against the database. Do not start servers on ports 3000–3002
or 3011 (other sessions use them).

Area: UI only — `packages/design-system/**` and `apps/web/**`. Do not edit `apps/api/**`.

Test runs on `/mnt/e` are slow: run package tests one at a time with `--maxWorkers=2`, and do not leave background tasks
waiting at the end — the run has a 30-minute limit, so finish code first, then gates.

Background: a design review compared the site with the approved Figma frames (file `1jzfujyx2OJ6EKDRD2X6Xm`, page
"Page 1" only). These three items were confirmed against the code, Figma and the running site. Several other items in
that review were wrong — do **not** change `FeaturedNews` (Figma shows the photo and the dark list as one joined card,
which is what it does now) or the `ReasonsSection` card heights (they already line up with the 542 px photo).

## 1. Homepage Gap section puts its only photo in the wrong slot

`packages/design-system/src/sections/GapSection/GapSection.tsx:26` does `const [small, tall] = images;`. The homepage
content has one photo (portrait, 821 × 1200), so it lands in `small`: the 220 × 181 slot, `hidden` below `sm`. Desktop
shows a small square and an empty area where the large photo belongs; mobile shows no photo at all.

Figma `411:3788` (1512 wide, RTL): the tall photo `411:3801` is 315 × 415 at x 428–743, next to the statement; the small
one `411:3798` is 220 × 181 at x 185–405, at the inline end. Both top-aligned at y 836. The current markup for two
photos is right; only the assignment is wrong.

Fix: with one image, it is the tall one (shown at every width). With two, keep today's order (`[small, tall]`) so
existing content does not swap — and document the order on the `images` prop. Update `GapSection.test.tsx`: one image
renders in the tall slot and is not `hidden`; two images render in their slots; none renders no photo column. Update
the story with a one-photo case.

The second photo is a content gap (the Figma one, `411:3800`, is a stock photo of a Tehran landmark — the client should
supply a replacement); report it, do not add content.

## 2. A failed image widens the page on phones (360 px → 460 px)

Reproduced: on `/ar` at 360 px, with every image failing to load, the document is 460 px wide. A `NewsGrid` `<li>`
(`packages/design-system/src/sections/NewsCard/NewsCard.tsx`, the `ul.grid` in `NewsGrid`) is a grid item with the
default `min-width: auto`; a broken `<img>` is no longer a shrinkable replaced element, so its alt text sets a 444 px
minimum and the single grid column grows past the viewport. With images loading there is no overflow.

Fix: add `min-w-0` to the grid items of `NewsGrid` and `CaseStories` (`CaseStories.tsx`, the `ul.grid` `<li>`), then
check every other design-system grid or flex row whose items contain an `<img>` (e.g. `ServiceCard` listings,
`OfficeCard`, `ArticleCardCompact`, `TeamSection`, `CredentialsGrid`, `HomeHero`, `PhotoQuoteBand`, `SignatorySection`)
and give those items `min-w-0` (or `overflow-hidden` on the image wrapper where the image is inside a rounded frame)
where they can be squeezed the same way. Do not change visible layout when images load — compare the stories before
and after.

Tests:
- Unit (design-system): `NewsGrid` and `CaseStories` list items carry `min-w-0`.
- e2e: add `e2e/specs/broken-images-mobile.spec.ts` — viewport 360 × 800, `page.route('**/uploads/**', r => r.abort())`
  plus abort `*.webp|*.jpg|*.png` requests for content images, then for `/ar`, `/en`, `/ar/about`, `/ar/services`,
  `/ar/sectors`, `/ar/articles` assert `document.documentElement.scrollWidth <= 360`. Write it and make sure it
  type-checks; you need not run it (it needs the full stack — I will run it).

## 3. Estimator fallback must keep the band and show the testimonial

When the estimator is not approved (its settings are still `draft`, so this is what visitors see today on Home, About,
Services, Service details, Sectors and Articles), `apps/web/src/components/EstimatorBlock.tsx` renders a plain dark
`bg-bg-hero` section with a title, a line and a button. That is not in Figma, it drops the testimonial that spec 003
requires ("Given the estimator is not approved, Then the section shows the testimonial and a contact call to action
instead of the widget" — `specs/003-public-site-pages/spec.md` acceptance scenario 2 of the estimator story), and it
sits dark-on-dark directly above the dark footer.

Fix: the fallback uses the same band as the approved estimator — `EstimatorSection` (Figma `411:3854`: page tone, line
art, the large heading with intro, and the testimonial on the light tone) — with a contact call-to-action card in
place of the estimator card: the existing `fallbackTitle` / `fallbackBody` / `fallbackCta` labels, the button to
`/contact` (localised), on the same dark card surface and size the estimator card uses, so the band keeps its Figma
light/dark rhythm. Suggested shape: let `EstimatorSection` take either `estimator` props or a `cta` slot (a
discriminated union, not two optional props); keep the `home` / `page` variants.
- With no testimonial either: the same band, CTA card, no testimonial — never the old dark section.
- Approved estimator but no testimonial: keep today's behaviour (fallback) — now the band with the CTA card.
- Fix the stale comment on `estimator` in `EstimatorBlock`'s props: service pages do pass it (from the services
  listing, `app/[lang]/services/[slug]/page.tsx:140`).
- Works without JavaScript (it is a link), Arabic and English, RTL/LTR mirrored.

Tests: design-system unit tests for `EstimatorSection` in CTA mode (testimonial present / absent, heading level,
button href); a web test for `EstimatorBlock` covering not approved + testimonial, not approved + none, approved. Add
a story for the CTA mode.

## Gates (paste the summary lines in your report)

- `pnpm --filter @repo/design-system test`, `pnpm --filter @repo/web test`
- `pnpm -w turbo run check-types lint`
- `pnpm --filter @repo/web build`

## Report

Each file changed with one line on why; which grids from item 2 you changed and which you left (and why); gate
results; content gaps for the client; anything not done. Do not commit.
