# Feature Specification: Admin Operations and Compliance Upgrades

**Feature Branch**: `005-admin-operations`

**Created**: 2026-12-10

**Status**: Draft

**Input**: User description: "Admin operations and compliance upgrades for the AA-CPA admin portal. Confirmed gaps from a
2026-12-10 review: audit trail and audit log screen; ordering for every ordered collection; draft preview for singleton
pages; system controls (refresh public site, maintenance mode); two-factor sign-in (deferred 2026-12-10); leads workflow (bulk updates,
activity timeline, WhatsApp/email follow-up); careers applications (inline CV preview, bulk status); media library;
revision history and rollback; Arabic admin interface. Bilingual Arabic-first, Saudi PDPL and SOCPA context, existing
permissions, no change to the public site design."

## Context

The review behind this spec was checked against the code on 2026-12-10. What exists today, so the stories below build on
it rather than repeat it:

- CV downloads are recorded as monitoring events; sign-in attempts and PDPL erasures have their own records. Nothing
  records PDPL exports, estimator pricing changes, content publish/unpublish/delete, user or permission changes,
  redirect changes or settings changes, and no screen shows any of it.
- Services, Sectors, FAQs, Offices, Client Logos, Credentials and Testimonials each have a display order, but the admin
  offers no way to change it. Job postings already have a reorder dialog (drag handle, keyboard, up/down buttons).
- Services and Sectors have a preview button; News and Jobs have previews. Home, About, Contact, Site Content and the
  Legal pages do not.
- Maintenance mode exists only as a server setting on the public site; the public site cache refreshes only after edits.
- The one-time-code screen is used only for password reset.
- Leads have no bulk actions, no activity history and no follow-up shortcuts. Applications already have assignment and
  notes and a CSV export, but no inline CV preview and no bulk status change.
- Every image field uploads a new file; there is no library, no revision history, and the admin is English-only although
  it can switch to right-to-left.
- Admins hold individual permissions (there are no roles); "partners" and "super-admins" below mean users holding the
  new permissions this spec introduces.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Audit trail and audit log screen (Priority: P1)

A partner needs to answer, for a regulator, a candidate or the firm itself: who downloaded this candidate's CV, who
exported or erased this person's data, who changed the estimator prices, who published or deleted this page, who gave
this user extra permissions. They open the Audit Log, filter by person, action, item or date range, and see every
matching event with who, what, which item, when, and the before/after values where they apply.

**Why this priority**: The firm is regulated (SOCPA) and processes personal data under PDPL. Without a record of
sensitive actions the firm cannot show accountability; the recording has to exist from launch day because events that
were never recorded cannot be recovered later.

**Independent Test**: Perform one of each recorded action as two different admins, then open the Audit Log as a user
with the audit permission and find each event by filtering; confirm a user without the permission cannot open it.

**Acceptance Scenarios**:

1. **Given** an admin downloads a candidate's CV, **When** a partner filters the Audit Log by that application,
   **Then** the download appears with the admin's name, the time and the application.
2. **Given** an admin changes an estimator price, **When** a partner opens that event, **Then** they see the old and
   new values.
3. **Given** an admin publishes, unpublishes or deletes any content item, **When** a partner filters by that item,
   **Then** each of those actions is listed in time order.
4. **Given** someone fails to sign in three times and then succeeds, **When** a partner filters by "sign-in" and that email address,
   **Then** the failed and successful attempts are listed with time and source address.
5. **Given** a user without the audit permission, **When** they open the Audit Log address directly, **Then** access
   is refused and the menu does not show it.
6. **Given** any user, including a holder of every permission, **When** they look for a way to edit or delete an audit
   event, **Then** none exists.

---

### User Story 2 - Put every collection in order (Priority: P1)

An editor wants the "Audit" service to show first on the website, or a new client logo to sit next to the bank logos.
They open the collection (Services, Sectors, FAQs, Offices, Client Logos, Credentials, Testimonials), choose "Reorder",
drag the item (or move it with the keyboard or up/down buttons), save, and the public site shows the new order.

**Why this priority**: Today the order of these items cannot be changed at all from the admin, so the firm cannot
arrange its own home page and services before launch.

**Independent Test**: Reorder one collection, save, reload the admin and the matching public page in both languages,
and confirm the new order holds in both places.

**Acceptance Scenarios**:

1. **Given** a collection with at least two items, **When** the editor drags the third item to the top and saves,
   **Then** the admin list and the public page show it first.
2. **Given** a keyboard-only editor, **When** they focus a row's handle and use Space and the arrow keys, **Then** the
   item moves and the change is announced to screen readers.
3. **Given** the editor reorders but closes without saving, **When** they reopen, **Then** the original order is shown.
4. **Given** two editors reorder the same collection, **When** the second saves after the first, **Then** the second
   is told the order changed meanwhile and sees the current order before saving again.

---

### User Story 3 - Preview a page before saving (Priority: P2)

An editor changes the Home hero text or a paragraph of the Privacy Policy and wants to see it on the real page, in
Arabic and English, before anyone else does. They choose "Preview", a private view of the public page opens with the
unsaved changes, and visitors still see the current version.

**Why this priority**: Mistakes on Home and Legal pages are the most visible; previews already exist for collection
items, so editors expect them here.

**Independent Test**: Edit a section without saving, open the preview in both languages, confirm the change shows there
and not on the live page.

**Acceptance Scenarios**:

1. **Given** unsaved changes to Home, About, Contact, Site Content or a Legal page, **When** the editor chooses Preview,
   **Then** the page opens with those changes in the chosen language.
2. **Given** a preview is open, **When** a visitor loads the same page, **Then** they see the saved version.
3. **Given** a preview link, **When** it is opened after it expires (30 minutes), **Then** it shows nothing private;
   before expiry the link works for whoever holds it, like the existing previews of services, sectors, articles and jobs.

---

### User Story 4 - Refresh the public site and plan maintenance (Priority: P2)

An administrator needs the public site to show a change immediately (for example after a data fix), or to take the site
offline for a planned window. In Settings they press "Refresh public site", or switch maintenance mode on with an
optional end time and bilingual message, and switch it off again, without asking a developer.

**Why this priority**: Both actions today need a developer and a server change; the firm should run the site itself.

**Independent Test**: Switch maintenance on, load the public site (maintenance page), switch it off (normal site); press
refresh after a direct data change and confirm the public page shows it.

**Acceptance Scenarios**:

1. **Given** maintenance mode is off, **When** an administrator switches it on and confirms, **Then** visitors see the
   bilingual maintenance page within one minute, and signed-in admins can still preview the site.
2. **Given** maintenance mode has an end time, **When** that time passes, **Then** the site comes back on its own.
3. **Given** an administrator presses "Refresh public site", **When** it finishes, **Then** they see that it succeeded
   or why it failed.
4. **Given** either action, **When** a partner opens the Audit Log, **Then** it is recorded.

---

### User Story 5 - Two-factor sign-in (Deferred)

Deferred by the owner on 2026-12-10; not part of this feature. The story number is kept so the others keep theirs.

---

### User Story 6 - Work through leads faster (Priority: P2)

The firm's coordinator receives a batch of enquiries. They select several and assign them to a partner or set them to
"contacted" in one step. On a lead they see its history (status changes, notes, assignment, who and when), and they
reply with one click by WhatsApp or email, with the lead's details and a greeting already filled in, in the lead's
language.

**Why this priority**: Leads are the firm's revenue; slow follow-up loses clients. These are daily tasks.

**Independent Test**: Select three leads, change their status in one step, open one and see the change in its history,
press WhatsApp and email and check the prefilled message.

**Acceptance Scenarios**:

1. **Given** several selected leads, **When** the coordinator sets status or assignee and confirms, **Then** all
   change and each lead's history records it.
2. **Given** a lead, **When** anyone changes its status, assignee or adds a note, **Then** the history shows who did it
   and when, newest first.
3. **Given** a lead with a phone number, **When** the coordinator presses WhatsApp, **Then** WhatsApp opens to that
   number with a greeting in the lead's language; for a lead without a phone number the button is not offered.
4. **Given** a lead with an email address, **When** the coordinator presses Email, **Then** their email program opens
   addressed to the lead with a subject and greeting.
5. **Given** a user with view-only lead permission, **When** they open leads, **Then** bulk actions are not offered.

---

### User Story 7 - Review applications faster (Priority: P2)

A hiring partner opens an application and reads the CV in the admin without downloading it, then shortlists or rejects
several applications at once.

**Why this priority**: Downloading every CV leaves personal data on laptops; inline viewing keeps it inside the portal.

**Independent Test**: Open an application, view the PDF CV inside the admin, confirm the view is audited; select three
applications and reject them in one step.

**Acceptance Scenarios**:

1. **Given** an application with a PDF CV, **When** the partner opens "View CV", **Then** it shows inside the admin and
   the view is recorded in the Audit Log like a download.
2. **Given** a CV that is not a PDF (for example a Word file), **When** the partner opens it, **Then** they are offered
   the existing download instead.
3. **Given** several selected applications, **When** the partner sets them to shortlisted or rejected and confirms,
   **Then** all change and each is recorded.
4. **Given** the viewer is left open, **When** the short-lived access (the existing CV link lifetime) expires, **Then** the CV is no longer reachable
   from that link.

---

### User Story 8 - Media library (Priority: P3)

An editor wants to use the office photo already uploaded for About on the Contact page. Instead of uploading it again,
they choose "From library", search, pick it, and its Arabic and English alt text come with it. An administrator
periodically reviews images no page uses and removes them.

**Why this priority**: Saves time and storage, keeps alt text consistent; not needed for launch.

**Independent Test**: Upload an image in one place, reuse it in another from the library, edit its alt text centrally
and see both places use it; list unused images and delete one.

**Acceptance Scenarios**:

1. **Given** images already uploaded, **When** an editor opens the library from any image field, **Then** they can
   browse and search them and pick one.
2. **Given** an image used in two places, **When** its alt text is edited in the library, **Then** both places use the
   new text unless a place set its own.
3. **Given** an image used anywhere, **When** someone tries to delete it, **Then** they are shown where it is used and
   it cannot be deleted until it is unused.
4. **Given** CV files, **When** anyone opens the library, **Then** CVs never appear in it.

---

### User Story 9 - Revision history and rollback (Priority: P3)

A partner notices the Privacy Policy changed wrongly last week. They open its history, compare two versions side by side
with the changes highlighted, and restore the earlier one in one step. The same works for estimator pricing.

**Why this priority**: Legal text and pricing are the riskiest edits; history gives a safe undo. Not needed for launch.

**Independent Test**: Edit a Legal page twice, open history, compare, restore the first version, confirm the public page
shows it and the restore is itself a new revision.

**Acceptance Scenarios**:

1. **Given** a Legal page or the estimator pricing has been saved several times, **When** a partner opens History,
   **Then** they see each saved version with who and when.
2. **Given** two versions, **When** they compare them, **Then** added and removed text or values are highlighted, in
   both languages.
3. **Given** an earlier version, **When** they restore it and confirm, **Then** it becomes current, the public site
   updates, and the restore appears as a new version and in the Audit Log.

---

### User Story 10 - Arabic admin interface (Priority: P3)

An Arabic-speaking staff member chooses Arabic in their profile; every menu, label, button, message and table heading in
the admin appears in Arabic, right-to-left, and their choice is kept for next time.

**Why this priority**: The admin can already switch to right-to-left, but with English text that is of little use to
Arabic-first staff. Useful, not blocking launch.

**Independent Test**: Switch a user to Arabic, walk every admin screen and confirm no English interface text remains
(content entered in English stays as entered); switch back.

**Acceptance Scenarios**:

1. **Given** a user chooses Arabic, **When** they use any admin screen, **Then** all interface text is Arabic and the
   layout is right-to-left.
2. **Given** a user chooses English, **When** they sign in later on another device, **Then** the admin is in English.
3. **Given** dates, numbers and amounts in the admin, **When** shown in Arabic, **Then** they follow Arabic formatting.

### Edge Cases

- An audit event cannot be written (storage error): the sensitive action (CV view or download, export, erasure,
  pricing change, publish, delete, permission change) does not go ahead; the user is told it failed. Sign-in attempts
  keep today's rule (a failed record never blocks sign-in and never switches the lockout off).
- An erased person's data appears in old audit events: the audit trail keeps no personal data beyond what identifies
  the action (for example a hashed email for erasures), so erasure does not need to rewrite the audit trail.
- A deleted admin user appears in old audit events: their name stays readable in the events.
- Reordering a collection that contains unpublished items: unpublished items keep their place in the order.
- A preview of a page whose saved version fails validation: the preview shows the same validation errors as saving.
- Maintenance mode on while an administrator is editing: the admin keeps working; only the public site is affected.
- Bulk update where some items fail (for example deleted meanwhile): the rest succeed and the user is told which failed.
- WhatsApp numbers stored in local Saudi format (05…): converted to the international form before opening WhatsApp.
- A media item used by a page that is later deleted: it becomes "unused" and can then be removed.
- Restoring a revision whose structure is out of date after a later change to the page's fields: restore is refused
  with an explanation rather than producing a broken page.

## Requirements *(mandatory)*

### Functional Requirements

**Audit trail (Story 1)**

- **FR-001**: System MUST record an audit event for: CV views and downloads; PDPL exports and erasures; sign-in
  attempts (success and failure); estimator pricing changes; publish, unpublish, create, update
  and delete of every content type (services, sectors, news, jobs, authors, article categories, job departments, site
  content, pages, legal pages, collections; for collections without a separate publish action, showing or hiding an
  item counts as publish or unpublish);
  reordering; user creation, deactivation, deletion and permission changes; redirect changes; settings changes,
  maintenance mode and public site refresh; revision restores; bulk lead and application changes; media deletions.
- **FR-002**: Each audit event MUST hold the acting user (or "system"/"anonymous"), the action, the item type and
  identifier, a readable item label, the time, the source address, and for changes the before and after values of the
  changed fields.
- **FR-003**: Audit events MUST be append-only: no user, whatever their permissions, can edit or delete them from the
  admin or the API.
- **FR-004**: The existing CV-download, sign-in and erasure records MUST appear in the same Audit Log, either moved into
  it or shown alongside, with no loss of history.
- **FR-005**: The Audit Log screen MUST filter by actor, action, item type, item, and date range, search by item
  label, page through results, and show event detail including before/after values.
- **FR-006**: Viewing the Audit Log MUST require a new audit-view permission; exporting it MUST require a separate
  audit-export permission and the export is itself audited.
- **FR-007**: Audit events MUST NOT contain candidate or client personal data beyond what identifies the action (for
  example a hashed email); CV contents, passwords, codes and tokens are never recorded.
- **FR-008**: Audit events MUST be kept for 5 years and then removed automatically (decided 2026-12-10).

**Ordering (Story 2)**

- **FR-009**: Services, Sectors, FAQs, Offices, Client Logos, Credentials and Testimonials MUST each offer a reorder
  view with drag handle, keyboard movement and up/down buttons, matching the existing job postings reorder.
- **FR-010**: Saving an order MUST update the public site's order in both languages and refresh the affected pages.
- **FR-011**: Reordering MUST require the same permission as updating that collection.
- **FR-012**: Saving an order that changed since it was loaded MUST be refused with a message and the current order.

**Preview (Story 3)**

- **FR-013**: Home, About, Contact, Site Content and each Legal page MUST offer Preview of unsaved changes in Arabic and
  English, using the same private preview mechanism as existing previews.
- **FR-014**: Previews MUST be created only by signed-in admins with permission to edit that page. A preview link MUST
  expire 30 minutes after it is created, MUST NOT be indexed by search engines or stored by shared caches, and MUST
  NOT change what visitors see. As with the existing previews, an unexpired link works for whoever holds it (decided
  2026-12-10); editors share it only with people allowed to see the draft.

**System controls (Story 4)**

- **FR-015**: Settings MUST offer "Refresh public site", which refreshes all cached public pages and reports success or
  failure.
- **FR-016**: Settings MUST offer a maintenance mode switch with an optional bilingual message and optional end time;
  turning it on asks for confirmation.
- **FR-017**: While maintenance mode is on, visitors MUST get the maintenance page; signed-in admins MUST still be able
  to preview pages (only with a valid, unexpired preview link; a visitor cannot bypass maintenance by setting a
  cookie); health checks keep working. The existing server setting MUST still force maintenance on.
- **FR-018**: Both controls MUST require a new system-control permission.

**Two-factor sign-in (Story 5)**: deferred; FR-019 to FR-023 are intentionally unused.

**Leads (Story 6)**

- **FR-024**: The leads list MUST allow selecting several leads and changing their status or assignee in one action,
  for users with the leads-update permission.
- **FR-025**: Each lead MUST show an activity history of status changes, assignment changes and notes, each with who
  and when.
- **FR-026**: Each lead MUST offer WhatsApp follow-up (when it has a phone number) and email follow-up (when it has an
  email), opening the user's own WhatsApp or email program with a prefilled greeting in the lead's language; the
  greeting text is editable in Settings in both languages.
- **FR-027**: Pressing a follow-up button MUST be recorded in the lead's history (follow-up started, by whom, when).

**Applications (Story 7)**

- **FR-028**: PDF CVs MUST be viewable inside the admin through the existing short-lived private link (same lifetime
  as the download link), recorded in the
  Audit Log as a CV view; other file types keep the download.
- **FR-029**: The applications list MUST allow selecting several applications and changing their status in one action,
  for users with the applications-update permission.

**Media library (Story 8)**

- **FR-030**: Every image field MUST let the editor upload a new image or choose one from the library.
- **FR-031**: The library MUST list uploaded images with preview, file name, size, upload date, uploader, Arabic and
  English alt text, and where each image is used; it MUST be searchable.
- **FR-032**: Alt text edited in the library MUST apply wherever the image is used, unless a place overrides it.
- **FR-033**: Images in use MUST NOT be deletable; unused images MUST be listable and deletable, and deletion is audited.
- **FR-034**: Private files (CVs) MUST never appear in the library.
- **FR-035**: Existing uploaded images MUST appear in the library after the change.

**Revisions (Story 9)**

- **FR-036**: Every save of a Legal page and of the estimator pricing MUST keep a revision with who and when.
- **FR-037**: Users with edit permission for that item MUST be able to list revisions, compare any two with changes
  highlighted in both languages, and restore one after confirmation; a restore creates a new revision and refreshes
  the public site.
- **FR-038**: At least the last 50 revisions per item MUST be kept.

**Arabic admin (Story 10)**

- **FR-039**: Every admin interface string MUST be available in Arabic and English; Arabic is right-to-left.
- **FR-040**: Each user's language choice MUST be saved with their account and apply on any device; new users default
  to Arabic; users who exist when this ships start in English and can switch (decided 2026-12-10).
- **FR-041**: Dates, numbers and amounts in the admin MUST be formatted for the chosen language.
- **FR-042**: System emails to admins (notifications, password reset) MUST use the recipient's language: the language
  of the admin user whose email address matches the recipient; for a notification address that belongs to no admin
  user, Arabic (decided 2026-12-10).

**General**

- **FR-043**: All new screens MUST meet WCAG 2.2 AA (keyboard use, labels, focus, contrast) in both directions.
- **FR-044**: All new actions MUST be checked on the server against the user's permissions, not only hidden in the
  interface.
- **FR-045**: The public site's design MUST NOT change; only the maintenance page message and preview behaviour are
  affected.

### Key Entities

- **Audit Event**: one recorded action — actor, action, item type, item identifier and label, time, source address,
  before/after values. Never changed after creation.
- **Display Order**: the position of an item within its collection; already exists for each ordered collection.
- **Maintenance Setting**: on/off, bilingual message, optional end time, who set it.
- **Lead Activity**: one history entry on a lead — type (status, assignment, note, follow-up), old and new value, who,
  when.
- **Media Item**: an uploaded image — file, dimensions, size, uploader, upload date, Arabic and English alt text, and
  its usages.
- **Revision**: a saved version of a Legal page or the estimator pricing — full content, who, when, and which revision
  it restored, if any.
- **User Language Preference**: Arabic or English, stored per user.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: For any recorded action, a partner finds the matching audit event in under 1 minute using filters.
- **SC-002**: 100% of the actions listed in FR-001 produce an audit event in acceptance testing; 0 audit events can be
  changed or deleted through the admin or the API.
- **SC-003**: An editor changes the order of any listed collection and sees it on the public site in under 2 minutes,
  without help.
- **SC-004**: Editors can preview every editable page in both languages before saving; 0 unsaved changes are visible to
  visitors.
- **SC-005**: An administrator turns maintenance mode on and off in under 1 minute, without a developer.
- **SC-006**: Not used (two-factor sign-in deferred).
- **SC-007**: A coordinator updates 20 leads' status in one action, under 30 seconds.
- **SC-008**: Hiring partners view PDF CVs without downloading them; CV downloads fall by at least half in the first
  month (measured from the Audit Log).
- **SC-009**: Reusing an existing image takes under 30 seconds; in the first month, editors pick existing images from
  the library for at least half of the image fields that reuse a photo already on the site.
- **SC-010**: A wrong edit to a Legal page or pricing is undone in under 2 minutes.
- **SC-011**: With Arabic chosen, 0 English interface strings remain on any admin screen.
- **SC-012**: All new screens pass automated accessibility checks with 0 serious or critical issues in both directions.

## Assumptions

- Stories are delivered in priority order; P1 (Stories 1 and 2) before launch, P2 and P3 after, each releasable alone.
- New permissions are added for audit view, audit export and system controls; existing permissions cover the rest.
  Super-admins are users given all permissions, as today.
- Audit recording starts when Story 1 ships; actions before that are only covered by the records that already exist.
- WhatsApp and email follow-up open the user's own apps; the portal does not send WhatsApp messages or store replies.
- Inline CV viewing is for PDF only; Word documents keep the download.
- Revision history covers Legal pages and estimator pricing first; other content types can be added later by the same
  mechanism.
- The media library covers public images only; CVs and other private uploads stay out of it.
- Translating content (pages, services) is not part of the Arabic admin interface; only the admin's own interface text.
- Out of scope: two-factor sign-in (deferred by the owner, 2026-12-10), Turnstile wiring, background queues (Redis/BullMQ), estimator and testimonial on service detail
  (tracked elsewhere), applicant CSV export (already exists), any change to the public site design.
