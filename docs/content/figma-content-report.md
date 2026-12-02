# Figma content, quote requests and fixes

Date: 2026-11-29. Source: Figma file `1jzfujyx2OJ6EKDRD2X6Xm`, approved frames on "Page 1".
Tested on a throwaway copy of the project in Chrome. Not tested on your local database, in Docker, on a server, or with a
real mail server.

## Run it locally

```bash
cd /mnt/e/www/aa-cpa
pnpm --filter @repo/api db:deploy     # once: three new database changes
pnpm build && pnpm start
pnpm --filter @repo/api content:figma # second terminal, with the site running
```

### Once, so saved content shows

The website caches pages for up to an hour. It is told to refresh only when both apps share a secret:

- `apps/api/.env`: set `WEB_REVALIDATE_SECRET` (it exists but is empty) and add `WEB_SERVER_API_KEY`.
- `apps/web/.env.local` (new file): the same two lines.
- Make each value with `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`, then restart both.

`WEB_SERVER_API_KEY` also stops the website's own page requests counting against the visitor rate limit. The loader prints a
warning when the refresh does not work.

About the content loader:

- It **overwrites the page texts** and **unpublishes everything that is not in its content** (nothing is deleted).
  `--keep-others` leaves other entries published.
- Run it even if you loaded earlier: the quote buttons, dates, texts, downloads and estimator question changed.
- It signs in with `SUPER_ADMIN_EMAIL` / `SUPER_ADMIN_PASSWORD` from `apps/api/.env`; if you changed that password, pass
  `ADMIN_EMAIL` and `ADMIN_PASSWORD`.
- It saves what was there to `apps/api/scripts/figma-content/backups/`. There is no automatic restore, so take a database
  dump if the current content matters.
- It refuses to load into any address other than this machine.
- It points notification addresses on the made-up `cpa-firm.sa` domain (from the first seed) to `aacpa.sa`.
- With the secret above, pages refresh within about half a minute afterwards.
- It empties search titles and descriptions marked `[اختبار]` or `[test]` (left by a browser test round); others stay.
- The estimator stays unpublished until its pricing is approved, and the testimonial beside it stays hidden until the
  estimator is approved (owner's decision: there is no Figma design for the testimonial alone); a contact band shows there
  instead. To see both locally, approve it in the admin (Estimator).

## Quote requests

Every "get a quote" button opens a popup: name, mobile, email, wanted service (required), company and details
(optional), and consent.

- Requests appear in the admin under **Inquiries** (the former "Leads & PDPL"), source **Quote request**, with the chosen
  service. The service's own recipients, or the default inbox, get an email; the visitor gets a receipt.
- A button on a service page or a home service card opens the popup with that service chosen. On the home page the
  service photo still leads to the service page.
- To make any other button open it, type `#quote` (or `#quote:service-slug`) as its link in the admin.
- Without JavaScript the same links lead to the contact page.

## Firm name

Written everywhere as **الشبيبشيري** / **Al-Shabibshiri**, as you instructed.

**Please check this against the commercial registration.** Figma spells it الشبيشيري in all 54 places that name the firm,
and so does the **logo artwork** (`packages/design-system/assets/brand/`), with "Al-Shabeeshiri" in English. The logo is
drawn artwork and was not altered: the designer needs to supply corrected files. The constitution was updated (1.0.1).

## Fixed

### From the earlier report

| # | Was | Now |
|---|---|---|
| 1, 2 | Articles page crash; cover details lost on save | Fixed earlier |
| 3 | Picture captions removed on save | Captions, picture sizes and alignment, text alignment and size, tables and checklists are kept and styled. The video button was removed from the editor because the site cannot show embeds. |
| 4 | Publish date could not be set | Articles and jobs have a publish date box; a future date keeps the item hidden until then |
| 5 | HTML tags shown in answers | Shown as plain text, including old answers; the seed is clean |
| 6 | 50 uploads per 15 minutes | 300 (uploads need a signed-in editor) |
| 7–9, 14–21 | Content ignored, hidden items listed, saved content not shown | Fixed earlier |
| 9 | Home text over the photo | The paragraph is clear of the figure in both languages |
| 10 | English footer name cut to "Al-" | Sized to fit on one line in both languages |
| 11 | Map pins mirrored in Arabic | Positions are from the left in both languages |
| 12 | Contents list started at 00 | Starts at 01 |
| 13 | Raw closing date, Hijri/Arabic digits on article pages | One date format everywhere |
| 22, 23 | Slow refresh queue; messages lost on restart | Fixed earlier |

### Things Figma shows that the system had no room for

- Reply-time card on the home service photos (admin: Home, Services block).
- Five featured articles (one large, four beside it).
- A separate picture for the article page (optional; the cover is used otherwise).
- Units on figures and registration numbers in both languages.
- PDF downloads: legal pages and any button can offer an uploaded PDF. The loader adds **sample** PDFs marked as not
  approved.
- Training length on jobs.
- Paragraph breaks in the About licence text.
- Estimator: Figma's first question, the yearly revenue as a typed amount. Prices and approval status are unchanged.
- "Our offices" column in the footer.

### Found while working through it

| Was | Now |
|---|---|
| Emails named a different firm ("Ahmad Abdullah CPA") | Correct name |
| Admin "Notifications" and "Spam" pages did not load or save anything | Both work; recipients can be set per service |
| Default inboxes pointed to `cpa.sa` and `cpa-firm.sa` | `aacpa.sa` |
| Bot protection did nothing, and no form showed it | Works on every public form once it is switched on, the site key is saved and `TURNSTILE_SECRET` is set on the API (save the Spam page again if you add the secret later) |
| A mail server that stopped answering held every later email | Sending gives up after a timeout and retries |
| Short contact messages failed with a general error | The form says 10 characters are needed |
| Word (DOCX) CVs refused, although specified | Accepted |
| Saving a service or sector invented an icon and empty texts | Nothing is added |
| Replacing a picture kept the old description | The description starts empty |
| Revenue bands could not be edited for a typed amount | Editable |
| Article paragraphs and job lists lacked their styling | Styled |
| Arabic "1 دقائق قراءة" | Correct wording |
| Header crowded between 1024 and 1280 px; article page scrolled sideways on phones | Fixed |
| Seed client logos were missing files | Sample placeholders; seeded credential entries start unpublished |
| Browsers reported a security-policy violation from the form validator | Gone |
| Compose files ignored `MAINTENANCE_MODE` | Passed through, with `TURNSTILE_SECRET` |

### Found by the browser tests and the security and code reviews

| Was | Now |
|---|---|
| An admin with only a view permission could read the stored mail password through the page-content address (already in the committed code) | That address answers page content only; notification and bot settings need their own permission |
| With the bot check unreachable or its secret wrong, forms showed "sent" and were lost; the same for a missing token | The visitor sees a failure message |
| Text typed during a picture or PDF upload was undone; saving or cancelling mid-upload lost or reopened the form | Text is kept, Save waits for the upload, a cancelled form stays closed |
| Emptied optional values stayed saved; an empty rating showed five stars | Removed; no rating shows none |
| Emptying a publish date did nothing | Published items are dated now, drafts lose the date |
| Sector "Key figures" and "Challenges" were accepted and discarded | Removed from the editor (nothing stores or shows them) |
| Articles page search text saved on the News screen did not appear | Both admin screens edit the same record |
| Notification settings could load forever without permission to view services | Inboxes stay editable, with a note |
| The estimator could resend a used bot-check token | Cleared with the widget |
| Old `.html` and `.php` addresses could not redirect; Arabic-only content was not marked on English pages | Both work |
| Admin browser tests still described the starter template | Rewritten for this site; two new settings tests |
| The manual browser-test job in CI could not pass | Repaired (not yet run on GitHub) |

## Design review against Figma (2026-11-30)

A separate reviewer compared every component with the approved "Page 1" frames, twice.

| Pass | Matches | Differs | No Figma design | Not checked |
| --- | --- | --- | --- | --- |
| First | 15 | 60 | 24 | 2 |
| Second, after the fixes | 47 | 30 | 24 | 2 |

The second pass also found ten new faults, one of them severe (the English homepage header broke on desktop). Those and the
listed remaining differences were then fixed and checked by measurement and screenshots. **The reviewer has not re-checked that
last round.** The homepage reference page differs from the Figma export in 7.4 % of compared pixels (10.8 % before); the
project's 5 % limit is still not met (placeholder pictures on that page and text rendering are part of the rest).

Main changes: correct header logo; utility bar order; background line art; most inner pages rebuilt to their frames (job,
article, contact, legal, service details, about, blog, careers, sectors); service counter; signature block; a LinkedIn field on
job applications and a company field on the contact form (shown by Figma); a header photo for legal pages; 8 articles per page
and 6 related articles; icons.

**Run the content loader again** (`pnpm --filter @repo/api content:figma`): headings, icons, phone format, map pins, legal
header photos and the testimonial rating changed.

### Found by a later browser check on Windows

Arabic text was drawn in **Arial** on every page on computers that have Arial (Windows, macOS): the Latin font's automatic
fallback stood before the Arabic font. Both reviews missed it because the test computer has no Arial, so it showed Almarai.
Fixed in `apps/web/app/[lang]/layout.tsx`; reproduced and confirmed with Arial installed, and covered by a new browser test.
The comparison figures above were measured in Almarai.

### Your decisions

These differ from Figma on purpose:

- Several colours are darker than Figma to stay readable, including the unselected service names on the homepage and the
  service counter.
- Figma uses the Readex Pro font in a few places; the project rules allow Almarai only. Two sector rows wrap differently.
- Figma shows Arabic-Indic digits in the top bar text; the rules ask for Western digits.
- Page numbers are larger and have arrows; page headers have a breadcrumb trail; the menu keeps Careers (it does not mark
  the current page yet); the footer has extra contacts and legal links; required fields have a star; the logo strip has a
  pause button.
- Service pages keep the "sectors we serve" links the admin saves.
- The question card on job and legal pages has no button; its title carries the saved link.
- The quote band on the articles and service pages is the one edited on the Services page.
- Figma orders the offices differently on About (Riyadh, Qassim, Khobar) and on the footer and contact page; one order
  drives all three (Riyadh, Khobar, Qassim).
- The "01 / 05" service counter sits centred under the list with no background and is not sticky, matching Figma
  (448:41848), while still counting along on scroll.
- The testimonial stays hidden until the estimator is approved (owner's decision: no Figma design for it alone).

### Content that still differs

The second large photo on the homepage is a watermarked preview in Figma and was not used; the homepage service names are
longer than Figma's; the estimator disclaimer is the long one; only one similar job is published per department; the logo
artwork keeps the old spelling. The reply-time card says "one business day" where Figma says "24 hours".

## Content decisions

- Dates are mock dates: articles October and November 2026 (the newest four are Figma's home selection), jobs close
  between January and March 2027.
- Arabic typos from Figma were corrected.
- Careers stays in the menu, although Figma's menu omits it.
- "Two offices" became three; the reply promise is "one business day" (the job and legal question cards still say two
  business days, as in Figma: change them in the admin if that is wrong).
- Where Figma has no text (14 articles, 4 jobs, 4 services), drafts were written (`drafts.mjs`).

## Needs you or the client

- **English text and all drafts** are unreviewed.
- **Logo files** with the corrected spelling.
- Real values for: the testimonial ("sample company"), phone, email, commercial registration and VAT numbers, social
  links, the three empty credential slots, and the PDF files.
- Permission to show the 41 client logos, and licences for the photos.
- Estimator prices and its approval.

## Behaviour to know

- A form sent faster than the shortest fill time, or with the hidden trap field filled, shows "sent" and nothing is
  saved (intended against bots).
- A missing or rejected bot check, or one that cannot be performed (Cloudflare unreachable, wrong secret), shows the
  visitor a failure message and saves nothing. This changes the original specification, which showed "sent".
- On a server that has been running, old messages stuck in "sending" are sent on the first cycle after the update:
  `SELECT * FROM email_outbox WHERE status = 'sending';`
- The admin allows 60 requests a minute to any one address; heavy scripted use reaches it.

## What was checked

- 2,108 unit tests (shared, design system, website, admin, API), type checks, lint (no errors), the production build
  and the Storybook build (all 192 examples open in a browser).
- Browser test suites on a new database: website 111, estimator draft state 1, old-address redirects 3 (with a
  temporary two-line list: the real list is still empty), component pages 32, admin 47. All pass. The homepage
  comparison screenshots were replaced because the design changed.
- No page overflows sideways at 320 to 1920 px in either language.
- Every admin record and page editor: each field saved, reloaded and emptied against the running system.
- A new database and an upgraded one: migrations, seed, loader (no failures, safe to repeat).
- In Chrome: the popup from the header, home cards, page buttons, service pages, the phone menu and a direct address, in
  both languages; the saved inquiry; both emails against a stand-in mail server; contact, job application (DOCX) and
  estimator forms with Cloudflare's test keys, including a rejected check; uploads while typing; layout from 320 to
  1920 px.
- Security review of the uncommitted changes: no new serious vulnerability.
- Not run: the API end-to-end tests (their setup resets the database), Lighthouse, Docker, and anything on GitHub or a
  server.
