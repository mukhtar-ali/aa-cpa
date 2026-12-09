# Style audit (T042b, 001 SC-007)

Question: how much of the styling in `apps/web/app/**` is written in the web app instead of coming from the design-system library?
Target: under 5 % of utility classes are non-layout.

## Method

Count every class in a `className` of `apps/web/app/**/*.tsx` (excluding `reference/`). A class is "layout" when it only arranges things
(flex, grid, gap, padding and margin, width and height, position, overflow, responsive prefixes). Anything else (colour, typography,
border, radius, background) is "non-layout". The script is the one-liner at the end of this file.

## Result (2026-11-23, after T017–T040)

| Measure | Value |
| --- | --- |
| Classes counted | 218 |
| Non-layout | 30 (13.8 %) |
| Of which not real styling | 5 (`ds-prose` is a library class, 2 font CSS-variable names) → about 11 % |

**Target not met.** Page bands use `Section`, headings use `Heading`, body text uses `Text`, and cards reuse `PerkTile`. What remains is
four repeated shapes the library does not have yet:

1. A framed figure with a dark caption (About, signatory photo): `rounded-cta bg-bg-inverse text-text-inverse`.
2. A facts list (`dl`) on the job page: `rounded-card bg-bg-surface-ice`, small muted labels.
3. The "this page is only in Arabic" notice on English article pages: `rounded-cta bg-bg-surface-ice text-body-sm`.
4. Numbered list rows (About commitments): `border-b border-solid border-border-subtle`, large accent numeral.

## Result (2026-12-09, after W1 / 003 D1)

Added `FigureCard`, `FactList`, `Notice`, `NumberedList` (`@repo/design-system/sections`) and `SurfaceCard` (`@repo/design-system/layout`),
extended existing primitives (`Heading` `tone="strong"`, `Text` `size="h5"` / `tone="heading"`, `Chip` `tone="inverse"`, `LogoMarquee`
`tone="transparent"`, `ArticleBody` `html` / `variant="compact"`), and replaced inline non-layout classes across `apps/web/app/**`.

| Measure | Before W1 (current tree) | After W1 |
| --- | --- | --- |
| Files scanned | 17 | 17 |
| Classes counted | 378 | 267 |
| Non-layout | 79 (20.9 %) | 9 (3.4 %) |

**Target met (3.4 % < 5 %).** Only 9 one-off structural/surface glue classes remain (`whitespace-pre-line`, `mix-blend-multiply`,
`divide-y`, `divide-border-subtle`, `bg-bg-hero` x2, `rounded-t-section`, `rounded-b-none`, `rounded-b-section`).

## Script

```sh
node scripts/style-audit.mjs
```
