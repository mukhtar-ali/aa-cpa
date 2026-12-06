# QA round 1 — public website (2026-11-30)

Source: the tester session's summary (1 blocker, 10 major, 21 minor, 6 cosmetic). The tester could not write its own
report; only the items below were passed on. The remaining minor and cosmetic items are still to be copied in from the
tester. Screenshots (WSL): `/tmp/claude-0/-mnt-e-www-aa-cpa/97a08af9-8483-4b2c-bd48-9d3dc4713173/scratchpad/qa/public/shots/`.

Not tested: real email, the human check, analytics, Safari, Firefox, real phones, screen readers.

| # | Severity | Problem | Batch | Status |
|---|---|---|---|---|
| 1 | blocker | Mobile typed as `055 123 4567` fails: page allows spaces, server schema (`SaudiMobileSchema`) does not | A | fixed in `74e9b85` (2026-12-02), verified locally |
| 2 | major | Forms send nothing without JavaScript / before it loads; typed text lost | C | fixed in `74e9b85` (2026-12-02), verified locally |
| 3 | major | Server-side rejections (long name/message, some emails) show only the general error; API sends `error: [string]`, web reads `errors: [{field}]`, and schema names differ from form names | A | fixed in `74e9b85` (2026-12-02), verified locally |
| 4 | major | English submissions saved as Arabic, Arabic receipt email: `LangMiddleware` never sets `req.lang` | A | fixed in `74e9b85` (2026-12-02), verified locally |
| 5 | major | `/api/og` returns 500 for articles and jobs | B | fixed, verified 2026-12-02 (not committed) |
| 6 | major | Titles "CPA Firm" / "محاسبون قانونيون"; contact description lists Jeddah | B | fixed, verified 2026-12-02 (not committed) |
| 7 | major | JSON-LD uses map pin positions as latitude/longitude | B | fixed, verified 2026-12-02 (not committed) |
| 8 | major | WhatsApp float never shows: content has a number but no link | B | fixed, verified 2026-12-02 (not committed) |
| 9 | major | "FAQs" button dead on 4 of 5 service pages (no FAQs) | B | fixed, verified 2026-12-02 (not committed) |
| 10 | major | Estimator quote form has no privacy policy link | C | fixed in `74e9b85` (2026-12-02), verified locally |
| 11 | major | Tab icon and web app name are the starter template's ("Starter") | B | fixed, verified 2026-12-02 (not committed) |
| m1 | minor | Menu does not mark the current page (content report wrongly says it does) | C | fixed in `74e9b85` (2026-12-02), verified locally |
| m2 | minor | Cookie banner covers main buttons at some sizes | C | fixed in `74e9b85` (2026-12-02), verified locally |
| m3 | minor | 4 of 8 sector links lead to an empty list | C | fixed in `74e9b85` (2026-12-02), verified locally |
| m4 | minor | Estimator turns 12.5 into 125; Arabic price range reads high to low | C | fixed in `74e9b85` (2026-12-02), verified locally |
| m5 | minor | Arabic CV file names saved garbled | C | fixed in `74e9b85` (2026-12-02), verified locally |
| — | design | Service counter: place under the list per Figma `448:41848` (owner decision) | B | fixed, verified 2026-12-02 (not committed) |

Briefs: `docs/briefs/qa1-batch-a-forms.md` (+ `qa1-batch-a2-finish.md`), `docs/briefs/qa1-batch-b-seo-chrome.md`, `docs/briefs/qa1-batch-c-forms-nojs-minor.md`.

Content the client must supply: office latitude/longitude (no location data is published until then); FAQs for local-content, tax-zakat-advisory, accounting-bookkeeping, financial-advisory (the FAQs button is hidden on those pages until then).
