# Production on Coolify: steps and decisions (aacpa.sa)

Written 2026-12-06 from the Coolify test deployment (`docs/launch/staging-verification-2026-12-06.md`). It replaces the
Caddy/VPS parts of `runbook.md` for a Coolify launch; the content, legal and sign-off parts of `go-live-checklist.md` and
`runbook.md` still apply. Items marked **(not yet verified)** have not been run on a real server.

## 1. Decisions to take before building production

| Decision | Recommendation | Why |
| :--- | :--- | :--- |
| Database | A separate **standalone MySQL 8 resource** in Coolify, not the MySQL inside the compose file | Coolify schedules, stores (S3) and restores backups only for standalone databases. The compose copy has no backup (finding V6) |
| Uploaded files | **S3-compatible bucket** (`S3_BUCKET_NAME` and keys on the API) | Then no files live on the server disk, and the bucket's own versioning is the backup. With local disk you must back up the `api-uploads` volume yourself |
| Application shape | Same three apps (api, admin, web) from the same repository; either keep the compose resource without its `mysql` service, or three Dockerfile applications as in `docs/DEPLOY.md` section 5 | Either works; the compose resource deployed cleanly on the test server |
| Branch | Deploy a **tag or the `main` commit**, not `staging` | Rollback by commit is then unambiguous |
| Web to API address | Point the website's server-side calls (`BASE_URL`) at the API's **internal** address (for a compose resource `http://api:3001`, set through `WEB_SERVER_API_URL`) | Every page render calls the API; going out through the public URL and Cloudflare adds latency to each render. Browser calls still use the public `NEXT_PUBLIC_API_URL`. Measure before and after (finding V2) |
| Web capacity | **Dedicated vCPUs, and more than one web instance** if the load test needs it | One web process renders about 14 ms of CPU per page, so about 70 pages/s per core on a fast desktop and about 30 on the shared ARM test server (`staging-verification-2026-12-06.md` V2). Pages cannot be cached because of the per-request CSP nonce. Measure with the k6 scripts on the real server before cutover; do not share the machine with unrelated applications |

## 2. Environment variables

Build-time values are baked into the web and admin bundles: changing them needs a rebuild, not a restart. Never reuse
test-server secrets; generate new ones (`openssl rand -hex 32`).

| Variable | App | When | Production value |
| :--- | :--- | :--- | :--- |
| `NODE_ENV` | api, web | runtime only (untick "Available at Buildtime"; Coolify warns otherwise) | `production` |
| `APP_ENV` | web | runtime | **`production`**. Anything else, or empty, makes the site `noindex`, `robots.txt` disallow-all and sends no HSTS |
| `CSP_MODE` | web | runtime | `report-only` for the first clean week, then `enforce` |
| `ADMIN_HSTS` | admin | runtime | `max-age=31536000; includeSubDomains` (empty sends no header; added in this change) |
| `DATABASE_URL` | api | runtime | the standalone MySQL's internal URL; the user must be URL-safe |
| `JWT_SECRET`, `CSRF_SECRET` | api | runtime | new random, at least 32 characters |
| `WEB_SERVER_API_KEY`, `WEB_REVALIDATE_SECRET`, `PREVIEW_SECRET` | api and web (same value on both) | runtime | new random |
| `WEB_REVALIDATE_URL` | api | runtime | where the API reaches the website, e.g. `http://web:3000/api/revalidate` |
| `ADMIN_PORTAL_URL`, `FRONTEND_URL` | api | runtime | `https://admin.aacpa.sa`, `https://aacpa.sa` (the origins CORS allows) |
| `API_PUBLIC_URL` | api | runtime | `https://api.aacpa.sa` (required with local file storage) |
| `TRUST_PROXY` | api | runtime | `1` behind Traefik (without it rate limits see one visitor) |
| `SWAGGER_ENABLED` | api | runtime | unset (off) |
| `SUPER_ADMIN_EMAIL`, `SUPER_ADMIN_USERNAME`, `SUPER_ADMIN_FULL_NAME`, `SUPER_ADMIN_PASSWORD` | api | runtime, for the first seed | real values; placeholders are refused; remove the password afterwards |
| `EMAIL_HOST`, `EMAIL_PORT`, `EMAIL_USERNAME`, `EMAIL_PASSWORD`, `EMAIL_FROM`, `SUPPORT_EMAIL` | api | runtime | the mailbox that sends enquiry notifications |
| `S3_BUCKET_NAME`, `S3_BUCKET_ACCESS_KEY_ID`, `S3_BUCKET_SECRET_ACCESS_KEY`, `S3_BUCKET_REGION` | api | runtime | the uploads bucket |
| `TURNSTILE_SECRET` | api | runtime | only if Turnstile is switched on in the admin |
| `VITE_API_URL` | admin | **build** | `https://api.aacpa.sa` |
| `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_SITE_URL` | web | **build and runtime** | `https://api.aacpa.sa`, `https://aacpa.sa` |
| `BASE_URL` (or `WEB_SERVER_API_URL`) | web | **build and runtime** | see the decision above |
| `NEXT_PUBLIC_FB_PIXEL_ID` | web | build | only if the client wants it |
| `MAINTENANCE_MODE` | web | runtime | unset (`true` shows a 503 maintenance page) |

GA4 and GTM ids are entered in the admin (SEO and tracking), not as variables. Leave consent version `1.0` as the legal
advisor approves it.

## 3. Domains

Attach in Coolify (Traefik issues the certificates once DNS points at the server): `aacpa.sa` and `www.aacpa.sa` to web
(redirect `www` to the apex), `admin.aacpa.sa` to admin, `api.aacpa.sa` to api. The `admin` and `api` names do not exist in DNS
today (section 4), so they can be created and tested before the switch.

## 4. DNS and email baseline for `aacpa.sa` (read from public DNS on 2026-12-06)

The domain is on Hostinger's parking name servers (`artemis.dns-parking.com`, `hermes.dns-parking.com`), and the current site
and mail are Hostinger.

| Record | Current value | Action at cutover |
| :--- | :--- | :--- |
| A `aacpa.sa` | `2.57.91.84`, `84.32.84.79` (TTL 60) | change to the Coolify server's IP |
| AAAA `aacpa.sa` | two Hostinger addresses (TTL 60) | **remove**, or set to the server's IPv6; a leftover AAAA sends part of the traffic to the old site |
| `www` | CNAME `www.aacpa.sa.cdn.hstgr.net` (TTL 300) plus A and AAAA answers | CNAME to `aacpa.sa`, or A to the same IP; remove the old AAAA |
| MX | `5 mx1.hostinger.com`, `10 mx2.hostinger.com` | **do not touch** (staff mailboxes) |
| TXT (SPF) | `v=spf1 include:_spf.mail.hostinger.com ~all` | keep; add the sender's include only if the API sends from another provider |
| DKIM | not visible (selector unknown) | read it from the Hostinger mail panel; keep it; add the new provider's DKIM if one is used |
| DMARC `_dmarc` | none | add `v=DMARC1; p=none; rua=mailto:<monitored address>` first, tighten later (`docs/launch/email-dns.md`) |
| CAA | none | optional; if added, allow `letsencrypt.org` |
| `admin`, `api` | do not exist | create A records to the server IP (can be done days earlier) |

TTLs on the A records are already 60 s, so no lowering step is needed. Save a zone export first. Check afterwards with
`dig +short MX aacpa.sa` and a test mail both ways.

## 5. Before the switch (T-7 days to T-1 hour)

1. Build production from the release commit on its own Coolify project; empty database, real secrets, seed the super admin.
2. Use temporary names (or a hosts-file entry) and run: health (`/api/health` on api and web), all sitemap URLs 200, security
   headers (`curl -sI`), the contact form and a job application (spam guard: a form needs a real `startedAt` age), an upload,
   admin sign-in, an edit that appears on the site within seconds (revalidation works).
3. Import the approved legacy redirects (admin, Redirects, Import CSV) and check a sample of old addresses with `curl -sI`.
4. Content audit 100 % approved, estimator prices approved, draft flag cleared (client).
5. Run Lighthouse (mobile) on home, about, services, contact, careers, an article and a job, and the load test, on production
   hardware (findings V1 and V2 set the targets).
6. Take a backup and **restore it into a scratch database** (section 6) before the switch.
7. Name the person who can decide a rollback and keep them reachable for the window.

## 6. Backups and the restore drill

**Backups (not yet verified on a real server).** With the standalone MySQL resource: in Coolify open the database, Backups,
schedule daily (for example `0 2 * * *`), save to S3, keep at least 14 daily copies. Add a weekly copy kept 8 weeks. Uploads
in S3: turn on bucket versioning. If uploads stay on disk, copy the volume nightly:

```
docker run --rm -v <api-uploads volume>:/data -v /backup:/backup alpine tar czf /backup/uploads-$(date +%F).tgz -C /data .
```

**Logical dump by hand** (any time, also before each release), on the server:

```
docker exec <mysql container> sh -c 'mysqldump -uroot -p"$MYSQL_ROOT_PASSWORD" --single-transaction --routines --triggers --databases "$MYSQL_DATABASE"' | gzip > aacpa-$(date +%F-%H%M).sql.gz
```

**Restore drill (target: under 60 minutes, record the real time).**

1. Note the start time. Create a scratch MySQL resource (or a throwaway container) on the same server, never on the live one.
2. Restore the latest backup into it: `gunzip -c <file>.sql.gz | docker exec -i <scratch mysql> mysql -uroot -p"<root password>"`.
3. Check: table list matches, row counts of `Service`, `Article`, `Job`, `Lead`, admin users exist, a sample article reads correctly.
4. Optionally start an API container against it with a different port and check `/api/health` and one public list.
5. Delete the scratch resource. Write the times (backup size, restore minutes) and any surprises into
   `specs/004-seo-compliance-launch/reviews/restore-drill.md`.

## 7. Release and rollback

- Every release deploys a **specific commit** (tag it, for example `v1.0.0`). A full build and start of a commit took 6 minutes
  on the test server (build about 5 minutes, start 30 seconds).
- **Rollback (target: under 15 minutes; not yet verified end to end):** in Coolify redeploy the previous good commit (set the
  commit on the resource and deploy, or redeploy an older successful deployment from the Deployments list; if the resource offers a
  Rollback button for an earlier image, that is faster). Do not roll back the database unless a migration caused the problem.
  Prisma migrations only add by default; check that the previous release still runs against the migrated schema before relying on this.
- **Rollback drill on the test server:** deploy a deliberately broken commit (for example an API that exits at start), confirm
  the previous containers keep serving until the new ones are healthy, then redeploy the good commit; record the minutes in
  `reviews/rollback-drill.md`.
- Migrations run at API start (`prisma migrate deploy`). Take a dump before any release that adds a migration.

## 8. Cutover (low-traffic window, Sunday morning Riyadh time)

1. Content freeze on the old site; manual backup (section 6); confirm all production containers healthy.
2. Confirm `APP_ENV=production`, `CSP_MODE=report-only`, `ADMIN_HSTS` set, `MAINTENANCE_MODE` unset.
3. Zone export saved. Change the records in section 4 (A to the server, remove AAAA, `www`). **Do not change MX or TXT.**
4. Watch propagation: `dig +short aacpa.sa @1.1.1.1` and `@8.8.8.8` until both show the new address (TTL 60, so minutes).
5. Verify within 15 minutes:
   - `curl -sI https://aacpa.sa/ar` returns 200, a valid certificate, `strict-transport-security`, and **no** `x-robots-tag: noindex`;
     the page source has no `noindex` meta and `robots.txt` allows crawling and lists the sitemap.
   - `curl -sI https://www.aacpa.sa/` redirects to the apex; `https://admin.aacpa.sa/` sends HSTS; `https://api.aacpa.sa/api/health` is 200.
   - A legacy address redirects (301) to its new page; the contact form delivers an email to the client; a job application arrives.
   - OG image check for one page in the Facebook and LinkedIn debuggers.
6. In Search Console verify the property and submit `https://aacpa.sa/sitemap.xml`; confirm GA4 events in DebugView after consent.
7. Keep the old site's static archive for 90 days.

## 9. After launch (hypercare, 14 days)

Daily: error log of api and web, uptime monitor, leads delivered, the email outbox (the admin has no screen for failed emails yet:
QA finding ADM-20), Search Console coverage, Core Web Vitals. After a clean week set `CSP_MODE=enforce`. After 30 days of clean
HTTPS on every host consider HSTS preload and DMARC `p=quarantine` (`docs/launch/hypercare.md`). Add an uptime check (for
example Uptime Kuma, already on this Coolify) on `/api/health` of api and web and on the home page, with a TLS-expiry alert.
