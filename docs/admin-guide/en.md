# Admin guide: aacpa.sa (English)

For the firm's staff. Admin portal: **https://admin.aacpa.sa**. Menu names below match the left-hand menu; screens may differ
slightly after updates. Every change you publish appears on the public site within about a minute, in both languages.

## 1. Signing in, your account and language
1. Open the admin address and sign in with your e-mail and password. After 5 wrong passwords within 15 minutes the account is locked for 15 minutes.
2. **User preferences → Profile / Account**: change your name and password. Use a long, unique password.
3. **Language**: open the **gear icon** at the top of any screen and choose العربية or English. The choice is saved with your account, so it follows you to other computers, and sets the reading direction and the language of the e-mails the portal sends you. New accounts start in Arabic. Text that people typed (names, messages, page content) is shown as it was written.
4. What you see depends on your **role**. If a menu item or button is missing, you do not have that permission; ask an administrator.

## 2. Publish an article (Articles & insights)
1. **Articles & insights → Add article**. Fill the **Arabic and English** fields: title, slug (the address part; lower-case, no spaces), summary, body.
2. Choose the **category**, **author**, **sector** and the cover image (add alt text in both languages and the licence note).
3. Open the **SEO** block: meta title (about 60 characters), meta description (120–160), optional social image. The preview shows how Google will display it.
4. Save as a draft, then use the article's **Preview** button to see it as visitors will, with a "draft" banner; it is never indexed.
5. Set the publish date (a future date schedules it), set status **Published**, and save. Check the live page in both languages.
6. Changing a slug later is safe: the old address redirects automatically to the new one.

## 3. Services, sectors and the order of lists
1. Open a service or sector, edit the Arabic and English text, FAQs and related content, keep titles unique, then save. An unpublished item disappears from the site and from search results after the next refresh.
2. **Reorder** (services, sectors, job postings, offices, FAQs, testimonials, client logos, credentials): press **Reorder**, then move a row by dragging its handle, with the keyboard (focus the handle, press Space, use the arrow keys, press Space again) or with the up and down buttons. Press **Save order**. Closing without saving changes nothing. Unpublished items are listed and keep their place. For FAQs, choose the page first.
3. If someone else saved a new order while you were working, you are told and shown the current order; make your change again.

## 4. Editing pages: preview and history
The **Home page**, **About page**, **Contact page** and **Site content & references** (header and footer, legal pages, offices and other lists) are edited here.

1. **Preview before saving**: on a page section, press **Preview** and choose Arabic or English. The website opens showing what you have typed, without saving it. Visitors do not see it.
2. The preview address is a **shareable link**: it works for **30 minutes** for anyone who has it, then shows nothing private. Send it only to people who may see the unpublished text.
3. If a field is invalid, Preview shows the same errors as Save and opens nothing.
4. **History** (legal pages and the fee estimator's prices): press **History** to see the last 50 saves with who made them. Tick two to compare them (added text is underlined, removed text struck through). **Restore** saves the chosen version as the current one; the replaced version stays in the history.

## 5. Inquiries
1. **Inquiries** lists contact and quote requests with their source, service and landing page. Search, or filter by status, source, service or date.
2. Open a row's details to read the message, the fee estimate the visitor saw, the internal **notes** and the **history** (status changes, assignments, follow-ups, with who and when).
3. Set the **status** (new → contacted → qualified → closed; use **spam** for junk) and the **assignee**.
4. **Several at once**: tick rows (or **Select all on this page**), choose the new status or assignee and apply. If one of them cannot be changed, the others are, and the failure is named.
5. **WhatsApp** and **Email** buttons open your own WhatsApp or mail program with a greeting in the person's language; you can change the text before sending. The start of each follow-up is recorded in the history. The greetings are edited under **System settings → Notifications & retention → Follow-up messages** (`{name}` becomes the person's name, `{service}` the service they asked about).
6. **Export CSV** for reporting. Open exports only from trusted sources; the export neutralises spreadsheet formulas.
7. An e-mail that failed to send is listed under **System settings → Email delivery**: press **Retry**.

## 6. Job applications (Careers)
1. **Careers**: create a job (Arabic and English text, department, location, type, closing date). After the closing date applying is disabled automatically.
2. The **Applications** tab lists the applications. Read the details, change the status (pending, reviewed, shortlisted, interview, offer, hired, rejected), assign and add notes.
3. **CVs**: a PDF CV opens inside the admin; a Word CV is downloaded. Every opening is recorded in the Audit log. The link expires after a few minutes; open the CV again if it does.
4. **Several at once**: tick applications, then **Shortlist**, **Reject** or choose **Another status** (at most 200 at a time). Those that cannot move to that status from their current one stay as they are. A rejected application cannot be moved again.
5. Applications are **deleted automatically after 12 months** (configurable under Notifications & retention). Download anything you must keep before then.

## 7. Media library
1. **Media library** holds every picture uploaded to the website (CVs are never in it). Each shows where it is used.
2. When a form asks for a picture, press **Choose from library** to reuse one; its descriptions come with it.
3. Edit a picture's **description (alt text)** in Arabic and English in the library: it changes everywhere the picture is used, except where a page has its own description.
4. A picture in use cannot be deleted; remove it from the listed places first. **Unused only** finds the ones you can clear out. Deleting is permanent.

## 8. Privacy requests: export and erase (Inquiries)
1. When a person asks for a copy of their data: confirm their identity by e-mail reply, then on **Inquiries → Personal data requests (PDPL)** enter their e-mail and press **Export JSON**. Send the file securely.
2. For erasure or withdrawal of consent: **Erase their data** with their e-mail. It permanently removes their inquiries, applications and CV files; the log keeps only an irreversible hash of the e-mail as proof.
3. Answer within the period set in the privacy policy (proposed 30 days). Keep the request e-mail.
4. Cookie choices are the visitor's own (footer "Cookie settings"); nothing to do in the portal.

## 9. Users and roles
1. **Users → Add user**: name, e-mail, role. The person receives an e-mail with a temporary password; they should change it after signing in.
2. **Roles**: each role is a set of ticks (view, add, edit, delete, publish and more, per area). Each user has one role. Give the least access needed. You cannot give a permission you do not hold.
3. Deactivate a leaver the same day. Never share accounts.

## 10. Audit log
1. **Audit log** shows who did what and when: changes, publishing, deletions, permission changes, CV openings, exports, erasures and sign-ins (including failed ones).
2. Filter by person, action, type of item or date, or search by item name or e-mail address. Open an event to see what changed.
3. Events cannot be edited or deleted. They are kept for **five years**, then removed automatically.
4. **Export CSV** takes the filtered list; the export itself is recorded.

## 11. Redirects
**Redirects → Add redirect**: from path (for example `/old-page`) to new path (`/ar/services/audit`), permanent (308) or temporary (307). The system rejects loops and joins chains. Bulk: **Import CSV** with columns `from,to,type`; all rows are checked first and nothing is saved if any row has an error. After launch, open the list sorted by **hits** weekly and add redirects for addresses that people still use.

## 12. Maintenance and refresh
**System settings → Maintenance & refresh** (needs the system permission):
1. **Refresh public site**: makes every page read its content again. Use it when a change does not show on the website.
2. **Maintenance mode**: visitors see a maintenance page with your Arabic and English message (or the standard one). Set **Ends at** to reopen automatically; without it, the site stays closed until you switch maintenance off. You can still look at pages with a preview link.

## 13. Other settings
- **Contact details, offices and social links**: **Site content & references → Header & footer** and **Offices**.
- **SEO settings**: default titles, social image, Google Tag Manager and Analytics IDs, consent version (increase it to ask every visitor again after a policy change).
- **Email settings** and **Notifications & retention**: sender, recipients of notifications, retention period, follow-up messages.
- **Spam & bot protection**: anti-spam options for the forms.
- **Fee estimator**: prices and ranges. Only approved prices are published; keep the draft flag on while editing.

## 14. Good practice checklist
- Fill **both languages** before publishing; the site shows Arabic-only items only in Arabic.
- Every image needs alt text in both languages and a licence note.
- Unique title and description on every page; no duplicate slugs.
- After publishing, open the live page on a phone.
- Never paste personal data from inquiries into articles or e-mails to third parties.

## 15. Getting help
Support contact and hours: ____________ . For an outage, call the escalation number on the go-live sheet.

---
*PDF export:* `pandoc docs/admin-guide/en.md -o docs/admin-guide/en.pdf --pdf-engine=xelatex` (Arabic: `pandoc docs/admin-guide/ar.md -o docs/admin-guide/ar.pdf --pdf-engine=xelatex -V dir=rtl -V mainfont="Noto Naskh Arabic"`).
