# Test-server verification (Coolify), 2026-12-06

Stack: commit `3b96903` deployed as one Docker Compose application on a Coolify server, behind Cloudflare, hosts
`cpa.mokhtarali.com` (site), `admin-cpa.mokhtarali.com` (admin), `api-cpa.mokhtarali.com` (API). `APP_ENV` empty (a
non-production host). The database held no content yet (the site shows placeholder images). Everything below was
measured from a Windows laptop through the public internet; nothing on the server was changed.

## Passed

| Check | Result |
| :--- | :--- |
| Build and start | Build about 5 min, containers up and API healthy 30 s later (deploy log 20:27:24 to 20:33:24) |
| Health | API and site `/api/health` answer 200 |
| Pages | All 20 sitemap URLs answer 200 (about 0.65 s each from here); unknown path answers 404; anonymous admin API answers 401; Swagger 404 |
| SEO tags | title, description, canonical, hreflang (ar, en, x-default to ar), Open Graph, Twitter card, 2 JSON-LD blocks, correct `lang`/`dir` |
| robots / sitemap | `robots.txt` disallows all; sitemap lists both languages with alternates |
| Security headers | API: HSTS, CSP `default-src 'none'`, nosniff, frame deny. Site: report-only CSP, nosniff, frame deny, referrer and permissions policy. Admin: `frame-ancestors 'none'`, nosniff, frame deny |
| CORS | Only the site and the admin origin are allowed; a foreign origin gets no allow header |
| Open Graph image | Rendered by the real image: Arabic in Noto Naskh, English correct |
| API throughput | `/api/health` at 100 concurrent connections: 590 req/s, no errors |

## Findings

| # | Severity | Finding | Status |
| :--- | :--- | :--- | :--- |
| V1 | high | **Website speed is below the go-live target.** Lighthouse mobile (simulated slow 4G) on the test server: performance 69 to 73, Largest Contentful Paint 7.1 to 8.3 s (target 90 and 2.5 s). Investigated locally on 2026-12-07 with the dev database (real content): (1) a client component imported `@repo/shared`, so every visitor downloaded the admin's zod schemas (214 KB, 60 KB compressed); (2) the home page told the browser to preload about 50 images (every client logo) because plain `<img>` tags had no `loading` attribute, so the hero image competed with them; the live test site hid this because it has no content yet. Both fixed in commit `0243ce3`. Same machine, applied throttling (1.6 Mbps, 150 ms RTT, 4x CPU), home page: weight 2349 KB to about 1540 KB, image preloads 51 to 2, blocking time 306 ms to 130 to 250 ms, performance 65 to 70 (services 75 to 78), largest paint still about 4 s. What remains on the path to first paint is the HTML (about 200 KB, half of it the RSC data Next sends with the page), one 81 KB stylesheet, eight font files (all four Almarai weights in both scripts are preloaded together, about 195 KB) and about 750 KB of JavaScript, which is now mostly the framework (React DOM with the RSC client 227 KB, router 129 KB) | partly fixed. Open: re-measure on the test server after deploying `0243ce3` (local runs do not see compression, so absolute numbers are pessimistic); fonts (preloading only the weights a page uses needs a decision on a possible flash of fallback text); the formal run on production hardware |
| V2 | high | **The website does not meet the load target (500 concurrent, p95 under 1 s).** Pages are rendered per request and sent `no-store` (the CSP nonce is per request), so no cache can absorb load. On the shared ARM test server: 23 to 32 pages/s, and at 100 concurrent connections the slowest 3 % took over 6 s with 9 timeouts. Locally (12-core desktop, one Node process, real content): home page 64 to 80 pages/s (about 14 ms of CPU per page), services and about pages 108 to 116/s; 10 connections gave a median of 135 ms, 50 connections 600 ms. Profile: the process spends little time in our JavaScript; most of it is in socket writes of the 200 KB response and in Next's page rendering. gzip costs nothing measurable (68 vs 64 pages/s). So the cap is roughly one page render per core per 14 ms, and the test server is about 2.5 times slower than this desktop because it is a shared ARM machine that also runs about twenty other applications. A load test of 500 virtual users with 5 to 10 s of reading time between pages is about 50 to 100 requests/s, which one process on this desktop would nearly meet, so the target is realistic on dedicated hardware with more than one web process | open: size production for it (dedicated vCPUs, run several web instances behind the proxy) and run the k6 scripts in `tests/load` from a separate machine against that; caching rendered HTML needs a nonce-free CSP (hashes), a larger change to consider only if the measured numbers fall short |
| V3 | medium | **Tap targets too small on Arabic pages:** the two footer links (privacy, cookie settings) fail the target-size audit | open |
| V4 | medium | **About 46 % of text on mobile is 11 px** (Lighthouse "legible font sizes" fails on every page). Probably the small captions and labels from the design | open: owner decision (Figma sizes) |
| V5 | medium | **The admin never sent HSTS on Coolify.** `ADMIN_HSTS` was documented but nothing read it (only the Caddy/VPS route sets it) | fixed in this change: the admin container renders its nginx config from a template, `ADMIN_HSTS` empty sends nothing, set it to `max-age=31536000; includeSubDomains` in production. Verified with nginx on a laptop; confirm on the next Coolify deploy with `curl -sI` |
| V6 | medium | **No automatic backups for this stack.** MySQL runs inside the compose application. Coolify's scheduled database backups only cover standalone database resources. Uploaded files sit in a compose volume as well | open: see `production-coolify.md` section 6 |
| V7 | low | Pages were not marked `noindex` while `robots.txt` blocked them | fixed (`367a3c2`) |
| V8 | low | The site sends `x-powered-by: Next.js` | open, optional |
| V9 | info | Lighthouse SEO shows 69 here only because the page is blocked from indexing (correct on a test server); every other SEO audit passes. Accessibility is 96 to 100, best practices 96 | re-run on production after cutover |

## Not run, with the reason

- **Restore drill** and **rollback drill**: they change the server, which also hosts other applications. Procedures and the
  numbers to record are in `production-coolify.md` sections 6 and 7. Evidence for rollback so far: a full rebuild and start
  of a given commit took 6 minutes, inside the 15 minute target.
- **Email DNS** (SPF, DKIM, DMARC, mail-tester): `aacpa.sa` is not switched yet; the baseline of its current records is in
  `production-coolify.md` section 4.
- **k6 load test and Lighthouse on the production domain**: after cutover.
- **Content-dependent checks** (content audit, JSON-LD validity per template, Rich Results Test): the test database has no content.
