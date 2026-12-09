# Performance (T041)

Status: **measured locally 2026-12-09** (production build from a clean checkout of `0f9aeb7`, `next start`, dev API with
the real content, Lighthouse CI 0.15 mobile preset with simulated slow 4G, one run per URL). Budgets: ≥ 0.9 for each
category, LCP ≤ 2.5 s, CLS ≤ 0.1. Not met for performance and LCP (finding V1 in `docs/launch`, open for production
hardware); SEO is low only because non-production builds are `noindex`.

## How to rerun

1. Start the API (seeded) and `pnpm --filter @repo/web build && pnpm --filter @repo/web start`.
2. `pnpm dlx @lhci/cli autorun --config=lighthouserc.json`
3. Record the scores per template below and fix regressions.

| Page | Perf | A11y | BP | SEO | LCP | CLS | TBT |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `/ar` | 71 | 97 | 100 | 69* | 10.2 s | 0 | 113 ms |
| `/en` | 72 | 100 | 100 | 50* | 10.1 s | 0.027 | 46 ms |
| `/ar/about` | 72 | 97 | 100 | 58* | 10.1 s | 0 | 84 ms |
| `/ar/services` | 74 | 97 | 100 | 58* | 9.4 s | 0.026 | 33 ms |
| `/ar/services/external-audit` | 74 | 97 | 100 | 58* | 8.8 s | 0 | 62 ms |
| `/ar/sectors` | 73 | 97 | 100 | 58* | 10.1 s | 0.026 | 65 ms |
| `/ar/articles` | 73 | 97 | 100 | 58* | 10.5 s | 0.026 | 55 ms |
| `/ar/articles/annual-audit-preparation` | 74 | 97 | 100 | 69* | 10.6 s | 0.026 | 52 ms |
| `/ar/careers` | 74 | 96 | 100 | 69* | 9.2 s | 0.026 | 54 ms |
| `/ar/careers/senior-auditor` | 74 | 97 | 100 | 69* | 8.6 s | 0.026 | 47 ms |
| `/ar/contact` | 74 | 97 | 100 | 58* | 8.4 s | 0.026 | 74 ms |
| `/ar/privacy` | 75 | 96 | 100 | 58* | 7.6 s | 0 | 76 ms |
| `/ar/terms` | 75 | 96 | 100 | 58* | 7.8 s | 0.026 | 56 ms |
| `/ar/accessibility` | 75 | 96 | 100 | 69* | 7.7 s | 0.026 | 40 ms |

* SEO findings:
- `is-crawlable` fails on every page: correct, because non-production builds send `noindex`.
- `meta-description` failed on 9 pages in the first run (all pages answered for the first time by a freshly
  started server). A rerun passed, and the HTML always carries a description in `<head>` (dictionary fallback in
  `page-metadata.ts`), also on a cold cache for a browser and for Googlebot. Treated as transient. Check again on
  staging.
- `link-text` on `/en`: the hero button "Learn more" to `/en/about` is generic link text. It is CMS content: suggest
  a descriptive label (for example "About the firm") to the client.

Other failing audits:
- `target-size` on Arabic pages: the two footer links, finding V3.

Local runs do not include the proxy's compression, so absolute LCP is pessimistic. Network shape and fixes so far are in
`docs/launch` (V1). Accessibility and best practices meet the budget everywhere.

`lighthouserc.json` uses the seed slugs (`saudi-corporate-tax-guide-2026`, `senior-audit-associate`, which CI seeds). The
dev database holds the loaded real content instead, so this run used `annual-audit-preparation` and `senior-auditor`.

## Known risks to check first

- Pages render per request (research R3 amendment); API calls are tag-cached, but TTFB depends on the API being close.
- Plain `<img>` is used in a few places (About, Careers team, PageHero from the library) instead of `next/image`: check LCP images have `fetchpriority` and sizes.
- `LogoMarquee` animates continuously; it respects reduced motion and has a pause button.
