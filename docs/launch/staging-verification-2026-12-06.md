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
| V1 | high | **Website speed is below the go-live target.** Lighthouse mobile (simulated slow 4G): performance 69 to 73 on home, about, services, contact and careers (target 90). Largest Contentful Paint 7.1 to 8.3 s. The biggest image is requested early (it is preloaded and only 3 KB) but waits behind about 1 MB of JavaScript (react-dom, the Next runtime with zod, and two 110 to 130 KB chunks; Lighthouse reports 437 KB unused). CLS is 0 to 0.002 and blocking time 70 to 170 ms, which are fine | open: needs a bundle review (what the client ships, zod in the client, code splitting); re-measure with real content and from a production-like host |
| V2 | high | **The website does not meet the load target (500 concurrent, p95 under 1 s).** Pages are rendered per request and sent `no-store` (the CSP nonce is per request), so no cache can absorb load. Measured with autocannon from one laptop: 25 connections gave 23 to 32 pages/s, median 0.7 to 1.0 s (the network floor from here is about 0.65 s); 100 connections gave 29 pages/s, median 2.4 s, slowest 3 % over 6.4 s and 9 timeouts. The server, not the network, is the limit at about 30 pages/s | open: decide between (a) caching rendered pages (needs a nonce-free CSP using hashes, or caching only the HTML shell), (b) more CPU for the web container, (c) accepting the limit for launch traffic. The k6 scripts in `tests/load` should still be run from a separate machine for the formal number |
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
