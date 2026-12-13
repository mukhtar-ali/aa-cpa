# Figma parity review (C1) — 2026-12-09

All 12 approved frames on Figma **Page 1** were compared side by side with the production build
(`next build && next start`, dev API, Arabic, 1512 px wide, reduced motion, images forced to load, page scrolled so
scroll-triggered reveals ran). The capture script and the comparison strips (Figma left, live right) are kept outside the
repo; recreate them with `capture.mjs` (Playwright and sharp).

| # | Frame | Node | Live route | Result |
|---|-------|------|------------|--------|
| 01 | Homepage – with logo lines | `411:169` | `/ar` | Matches. See H1–H3 |
| 02 | About | `445:36452` | `/ar/about` | Matches |
| 03 | Services | `448:41066` | `/ar/services` | Matches. See S1 |
| 04 | Service detail | `448:41873` | `/ar/services/external-audit` | Matches |
| 05 | Articles | `473:36031` | `/ar/articles` | Matches |
| 06 | Article | `506:2706` | `/ar/articles/annual-audit-preparation` | Matches |
| 07 | Careers | `519:38941` | `/ar/careers` | Matches |
| 08 | Job | `514:3194` | `/ar/careers/senior-auditor` | Matches. See J1 |
| 09 | Contact | `524:3651` | `/ar/contact` | Matches |
| 10 | Privacy | `525:3854` | `/ar/privacy` | Matches |
| 11 | Terms | `525:4136` | `/ar/terms` | Matches (same template as Privacy) |
| 12 | Sectors | `547:4555` | `/ar/sectors` | Matches |

Layout, grid, type scale, colours, radii, section order and section backgrounds match on every page. Page heights are
within ±3% of the frames, except where the content is longer (Services has 6 services against 5 in the frame).

## Fix (batch W3)

- **H1 — the hero paragraph leaves one word alone on its last line.** At 1512 the home hero intro (`HomeHero`, `Text
  size="lg"`, `lg:col-span-4`) is about 20 px narrower than in the frame, so "أشهر." drops to a line by itself. Add
  `text-pretty` to that paragraph. Do not widen the column, because the grid is correct.
- **J1 — the job breadcrumb's middle item reads "الوظائف الشاغرة"; the frame reads "الوظائف".** Cause:
  `careers/[slug]/page.tsx:63` reuses `t.backToJobs`, the label for the "back to jobs" button. The breadcrumb should
  use the nav label for Careers. The button keeps `backToJobs`.
- **D1 — hydration warning on the job page (dev console).** `ApplicationFormLayout.tsx:230` sets `method="post"` and
  React renders `POST` on the server for a form with a server action. Write `method="POST"`. This is older than W1.
- **D2 — `RouteFocus` moves focus to `<main>` on first load in dev.** StrictMode runs the effect twice, so the
  `first` flag is already cleared on the second run and `<main>` shows its focus ring under the header. Production
  runs the effect once and is not affected. Track the previous pathname instead of a one-time flag. This is older
  than W1.

## Already decided or in progress

- The active nav link is underlined; it should change colour only. This is fixed in **W1** (decided 2026-12-09).
- Careers ("الوظائف") appears in the nav but not in the frames. It stays (decided 2026-12-09).

## Intentional differences (keep)

- **Logo marquee "pause" button.** WCAG 2.2.2 requires a way to stop moving content.
- **Breadcrumbs on the service detail page**, consistent with the Article and Job frames.
- **Footer:** WhatsApp and working hours in the contact row, Careers in quick links, and legal links (terms,
  accessibility, cookie settings) in the bottom bar. These are compliance and navigation additions.
- **Required-field asterisks and a privacy-policy link** in the Contact and Apply forms.
- **Estimator fine print** is the approved disclaimer text, which is longer than the frame's placeholder line.

## Content differences, not design (owner/client)

- **H2 — Home services tabs:** the six real service names are longer than the four in the frame, so they wrap to two
  lines. The layout is correct.
- **H3 — Credentials ("موثقون لدى"):** two logos are live; the frame shows five slots.
- **S1 — Services list:** the sixth service, "الاشراف المحاسبي لمشاريع الخارطة", has no image and a placeholder
  description ("مثال …"). It shows publicly on `/ar/services`, the home tabs and the footer. It should be finished or
  unpublished in the admin before launch.
- Office order and count ("ثلاثة مكاتب" against "مكتبان"), the floating stat ("يوم عمل واحد" against "24 ساعة"),
  photos and dates all come from the CMS.

## Earlier design-critique items now judged

| Critique item | Verdict |
|---------------|---------|
| ServiceTabs titles wrap | Content length, not layout (H2) |
| Service CTA icons | Match the frame (chat and question icons in their circles) |
| Signatory block alignment (About) | Matches the frame |
| Stray last word in the hero | True. Fix H1 |

## Notes

- Share links show `http://localhost:3000/...` locally because `NEXT_PUBLIC_SITE_URL` isn't set in
  `apps/web/.env.local`. Production sets it from `WEB_DOMAIN` (`deploy/vps/docker-compose.prod.yml`).
- Other widths (1024, 768, 360) and English: see the overflow scan entry in `docs/STATUS.md`.

## 768, 1024 and English — 2026-12-09

Figma Page 1 has only the 1512 Arabic frames, so these widths and English were reviewed against the 1512 design and
SC-001 rather than side by side. All 12 pages were captured at 768 and 1024 in both languages and in English at 1512
(60 captures, dev server on the current code), each with DOM checks: horizontal overflow, elements past the viewport,
clipped text, broken images, Arabic text left in English pages, page direction and logo side, small tap targets.

Result: no horizontal overflow, no broken images, no Arabic in English pages; `dir` and the logo side are right on every
page, and English mirrors Arabic section by section. Two layout bugs, both fixed in the design system:

- **R1 — Services cards at 768.** `ServiceCard` went two columns at `md` with a fixed 429 px image, leaving about 210 px
  for the text, so titles broke one word per line. It now goes two columns at `lg`; tablets stack like phones.
- **R2 — Careers team photo at 1024.** `TeamSection` used fixed columns (`32.5rem` + `35rem`) at `lg`, 1104 px in a
  976 px container, so the photo ran 112 px past the edge and was cut off. The columns are now
  `minmax(0, …)`: the same widths at 1512, narrower at 1024.

Minor, not changed:

- The language switch in the top bar (`EN`) is 37 × 22 px, under the 24 px target size; it passes WCAG 2.5.8 through
  the spacing exception, since nothing else is within 24 px.
- At 1024 the Arabic top bar shortens the 3E membership line with an ellipsis.
- At 768 Arabic, the footer's "إلى الأعلى" wraps onto two lines.
- Content: the placeholder service shows as "test content" in English (Arabic: "الاشراف المحاسبي لمشاريع الخارطة"), in the
  services list, the home tabs and the footer.

## 360 — 2026-12-09

All 12 pages in both languages at 360 (24 captures, the same DOM checks, dev server on `b5ea811`): no horizontal
overflow, no clipped text, no broken images, no Arabic in English pages, `dir` and logo side right on every page. Every
section stacks to one column in Figma's section order; cards, forms, filters, the job meta pills and the footer columns
wrap cleanly. No changes needed. (A first run hit a restarting local API: one Careers 500 and some images; a rerun on a
settled API was clean.) The placeholder service no longer appears: the services list shows five services.
