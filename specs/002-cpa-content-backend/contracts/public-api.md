# Public API contract (`apps/api`, consumed by `apps/web`)

**Feature**: `002-cpa-content-backend`

- Base: `${BASE_URL}`; language via `?lang=ar|en` or `Accept-Language` (existing `lang.middleware`); default `ar`.
- All `GET` responses are localized (plain strings) by `LocaleInterceptor`, validated by the `*WebSchema` named
  below (in `@repo/shared`), and cacheable (`Cache-Control: public, s-maxage=300, stale-while-revalidate=86400`)
  unless `X-Preview-Token` is present (`no-store`, includes unpublished).
- Entities with missing English text return Arabic values and `isFallback: true`.
- Errors: existing exception filter shape `{ statusCode, message, errors?: { field: message }[] }` with localized
  messages.
- Endpoint paths are added to `endpoint` in `packages/shared/src/utils/endpoint.ts`.

## Site

| Method & path | Response schema | Notes |
| --- | --- | --- |
| GET `/api/site/chrome` | `SiteChromeWebSchema` | header nav, utility bar, footer (incl. services list and offices), socials, contact channels, legal ids |
| GET `/api/site/seo-global` | existing `GlobalSeoSettingsModelWeb` | unchanged |

## Pages (one call per page: SEO + page section + referenced collections)

| Method & path | Response schema |
| --- | --- |
| GET `/api/pages/home` | `HomePageWebSchema` = `{ seo, hero, gap, clients: { rows: LogoItem[][] }, services: { …block, items: ServiceSummary[] }, reasons, credentials: { …, logos }, process, partnerQuote, news: { …, items: ArticleSummary[] }, estimator: EstimatorPublicSchema \| null, testimonial }` |
| GET `/api/pages/about` | `AboutPageWebSchema` (incl. credentials, clients, offices, testimonial, estimator) |
| GET `/api/pages/services` | `ServicesPageWebSchema` (incl. services list, partner quote, estimator, testimonial) |
| GET `/api/pages/sectors` | `SectorsPageWebSchema` (incl. sectors, clients, featured sector band, case stories, estimator) |
| GET `/api/pages/articles?category=&page=&pageSize=` | `ArticlesPageWebSchema` `{ seo, hero, featured: ArticleSummary[], categories, items: Paginated<ArticleSummary>, partnerQuote, estimator, testimonial }` |
| GET `/api/pages/careers?department=` | `CareersPageWebSchema` (incl. departments, jobs, perks, team, hiring steps) |
| GET `/api/pages/contact` | `ContactPageWebSchema` (incl. channels, offices, faqs scope=contact, service options) |
| GET `/api/pages/legal/:key` (`privacy` \| `terms` \| `accessibility`) | `LegalPageWebSchema` |

Changed 2026-11-30 (design review): the articles page lists 8 per page unless `pageSize` says otherwise; `LegalPageWebSchema.hero`
may carry an `image`; job summaries and details carry `postedAt`; the language switch of the site chrome is labelled `EN` on
Arabic pages. The web app takes the partner quote of the articles and service pages from `/api/pages/services`.

## Collections & details

| Method & path | Response schema | Notes |
| --- | --- | --- |
| GET `/api/services` | `ServiceSummaryWeb[]` | ordered |
| GET `/api/services/:slug` | `ServiceDetailWebSchema` | hero, statement, audience, methodology, deliverables, whyUs, faqs, sharedCtas, related sectors, partnerQuote, estimator, testimonial, seo; `{ redirectTo }` if slug moved; 404 otherwise |
| GET `/api/sectors` | `SectorSummaryWeb[]` | |
| GET `/api/articles?category=&sector=&service=&page=&pageSize=&featured=` | `Paginated<ArticleSummaryWeb>` | `sector` filter powers sector "learn more" |
| GET `/api/articles/:slug` | `ArticleDetailWebSchema` | body HTML, toc `[{id,label}]` (a number typed before a heading is left out of its label), author, tags, related (6: same category first, then the newest others), seo |
| GET `/api/jobs?department=&page=` | `Paginated<JobSummaryWeb>` | open jobs only |
| GET `/api/jobs/:slug` | `JobDetailWebSchema` | summary rows, responsibilities, requirements, benefits, similar jobs (3), `isOpen` |

## Estimator

| Method & path | Body | Response |
| --- | --- | --- |
| GET `/api/estimator` | — | `EstimatorPublicSchema` (questions, labels, disclaimer) or 404 when not approved |
| POST `/api/estimator/estimate` | `EstimateRequestSchema` `{ answers: Record<questionId, string \| number> }` | `EstimateResponseSchema` `{ min, max, currency: 'SAR', disclaimer, isDraft }` — throttled 30/10 min |
| POST `/api/estimator/quote` | `QuoteRequestSchema` `{ answers, range, fullName, mobile, email, landingPath?, consent: true, website: '', startedAt, turnstileToken? }` | `201 { ok: true }`; lead with `source = estimator` |

## Forms

| Method & path | Body | Response |
| --- | --- | --- |
| POST `/api/contact` | `ContactRequestSchema` `{ fullName, company?, mobile, email, serviceId?, message, landingPath?, consent: true, website: '', startedAt, turnstileToken? }` | `201 { ok: true }`; 422 with field errors |
| POST `/api/quote-request` | `ServiceQuoteRequestSchema` `{ fullName, mobile, email, serviceId, company?, message?, landingPath?, consent: true, website: '', startedAt, turnstileToken? }` | `201 { ok: true, id }`; 400 with field errors; 5 per 10 min per visitor. Lead with `source = quote`; staff notice to the service's recipients (else the default inbox) and a receipt to the visitor. A `serviceId` that no longer exists is saved without a service |
| POST `/api/jobs/:slug/apply` | multipart: `JobApplicationSchema` fields `{ fullName, email, mobile, linkedinUrl?, motivation?, consent, website, startedAt, turnstileToken? }` + `resume` file | `201 { ok: true }`; 409 job closed; 413/415 file errors |

## Analytics ingestion (existing monitoring module)

| Method & path | Body | Notes |
| --- | --- | --- |
| POST `/api/monitoring/events` (existing ingestion route; path per `endpoint.monitoring`) | `MonitoringEventSchema` `{ name, path, lang, props: Record<string, string \| number> }` | throttled; rejects personal-data keys (`email`, `phone`, `mobile`, `name`, `message`). Estimator completions are counted server-side only (`estimator.completed` written by `POST /api/estimator/estimate`); the web does not send `estimate_completed` here, to avoid double counting. |

Estimator blocks are returned only on: home, about, services, service detail, sectors, articles (Figma Page 1).

## Preview

| Method & path | Notes |
| --- | --- |
| Header `X-Preview-Token: <jwt>` on any GET above | token from admin `POST /api/preview/token`; includes drafts, `no-store` |

## Amendments (2026-11-29)

**Bot checks (every public form, job applications included).** A filled honeypot or a submission faster than
`spam-settings.minFillSeconds` (default 3) answers `201` and saves nothing. Turnstile is demanded only when
`turnstileEnabled`, a site key and `TURNSTILE_SECRET` are all present (the same rule decides whether the website shows
the widget). A missing or rejected token answers `403`; a check that cannot be performed (Cloudflare unreachable, wrong
secret) answers `503`. Both save nothing and the website says the form failed.

**Résumés.** PDF or DOCX, 5 MB, content checked.

**Site chrome** adds `quoteServices: { id, slug, title }[]` (choices of the quote popup), `humanCheck?: { siteKey }`,
an "offices" footer column, and accepts footer registry entries and contact values in both languages.

**Page payloads.** Home service cards: `ctaTarget: 'quote'` makes `href` `#quote:{slug}` with `detailsHref` for the
service page; optional `highlight { label, value, note? }`. Figure prefixes and suffixes may differ by language.
Services page adds `shared` (FAQ titles and cards). Articles: `pageImage?`, first visible `sector` / `service` title on
summaries, contents list numbered from 1, up to five featured. Jobs: `duration?`; an empty field is left out. Missing
images are a decorative placeholder; fallback copy follows the requested language. FAQ answers are plain text.

**Website server identity.** `X-Web-Server-Key: WEB_SERVER_API_KEY` identifies the website's server: its reads are not
rate limited; with `X-Visitor-IP` its writes are limited, checked and recorded per visitor. Request logs redact secrets.
