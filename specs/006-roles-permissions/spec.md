# Feature Specification: Roles and Permissions

**Feature Branch**: `006-roles-permissions` (built on `staging`)

**Created**: 2026-12-12

**Status**: Draft

**Input**: User description: "Roles and permissions management for the admin portal, built before feature 005 batch B4.
The admin defines roles (create, rename, copy, delete) and ticks what each may do per area: View, Add, Edit, Delete,
Publish (separate from Edit), plus Export, Erase and other area actions. Each user has exactly one role, replacing
per-user ticks. A locked Super Admin role; nobody can grant more than they hold; role changes are audited and take
effect on the user's next action. The legacy 'Manage Content' permission is removed. Existing users are converted so
nobody gains or loses access. Areas and actions are fixed by the software; roles and their ticks are admin data."

**Decisions taken with the owner (2026-12-12)**: one role per user; Publish is its own tick; built now, before feature
005 batch B4. Changing anything already live needs Publish (no approval queue).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Define roles and what each may do (Priority: P1)

A partner opens **Roles**, creates "Content editor", ticks View, Add and Edit for Services and Articles, and saves. The
grid shows one row per area and one column per action, so anyone can read at a glance what a role may do.

**Why this priority**: it is the request itself; everything else depends on roles existing.

**Independent Test**: create, rename, copy and delete a role and reopen it to see the ticks kept.

**Acceptance Scenarios**:

1. **Given** the Roles screen, **When** a role is created with an Arabic and an English name and some ticks, **Then** it
   is listed with its number of users and reopens with the same ticks.
2. **Given** a row, **When** Add, Edit, Delete or Publish is ticked, **Then** View for that area is ticked with it.
3. **Given** an existing role, **When** it is copied, **Then** a new role with the same ticks opens for renaming.
4. **Given** a role that users hold, **When** someone tries to delete it, **Then** it is refused and the users are named
   so they can be moved first.
5. **Given** the Super Admin role, **When** it is opened, **Then** every tick is on and nothing can be changed, renamed
   or deleted.
6. **Given** a user who may manage roles but does not hold "Erase leads", **When** they edit a role, **Then** that tick
   cannot be turned on.

---

### User Story 2 - Give each user a role (Priority: P1)

The user form has a **Role** choice instead of a list of individual permissions. Changing it takes effect on the
person's next action.

**Why this priority**: without it roles do nothing.

**Independent Test**: move a signed-in user from "Content editor" to "HR" and see their access change without signing
out.

**Acceptance Scenarios**:

1. **Given** a new user, **When** they are created, **Then** a role must be chosen.
2. **Given** a signed-in editor, **When** their role loses "Edit services", **Then** their next save of a service is
   refused and their menu reflects the change after the next page load.
3. **Given** a manager, **When** they assign roles, **Then** only roles whose ticks they all hold can be chosen, and they
   cannot change their own role.
4. **Given** the last active Super Admin, **When** anyone tries to move, deactivate or delete them, **Then** it is
   refused.

---

### User Story 3 - Nobody gains or loses access on the day (Priority: P1)

When the release goes live, every existing user already has a role that allows exactly what they could do before.

**Why this priority**: a wrong conversion would either lock staff out or hand out access.

**Independent Test**: compare, for every existing user, what they can do before and after the conversion.

**Acceptance Scenarios**:

1. **Given** users with identical permissions, **When** converted, **Then** they share one role.
2. **Given** a user holding every permission, **When** converted, **Then** they are Super Admin.
3. **Given** a user with no permissions, **When** converted, **Then** they hold a "No access" role.
4. **Given** a user who held "Manage Content", **When** converted, **Then** they keep everything it opened: uploads,
   page content, SEO, system and email settings, estimator pricing and notification settings.
5. **Given** the conversion was already run, **When** it runs again, **Then** nothing changes.

---

### User Story 4 - Separate publishing from editing (Priority: P2)

An editor prepares a draft article; a partner publishes it.

**Why this priority**: valuable for review before content reaches the public, but roles work without it.

**Independent Test**: with a role that has Add and Edit but not Publish, create an item and try to publish it.

**Acceptance Scenarios**:

1. **Given** no Publish tick, **When** the user creates a service, sector, article or job, **Then** it is saved as a
   draft and no publish control is offered.
2. **Given** no Publish tick, **When** publishing or unpublishing is attempted by any route, **Then** it is refused.
3. **Given** no Publish tick, **When** the user saves or deletes something already visible on the website (a published
   item or a page section), **Then** it is refused, the screen says that putting it on the website needs Publish, and
   they can still preview their change and send the link to someone who has it.
4. **Given** no Publish tick, **When** the user edits or deletes a draft, **Then** it works with Edit or Delete alone.

---

### User Story 5 - The admin shows only what the role allows (Priority: P2)

Menus, screens, tabs and buttons a role does not allow are not shown, and opening their address directly is refused.

**Why this priority**: today several screens offer controls that then fail.

**Independent Test**: sign in with a role that has one area only and visit every menu entry and address.

**Acceptance Scenarios**:

1. **Given** a role with View only, **When** the user opens a list, **Then** Add, Edit, Delete and Publish are absent.
2. **Given** a role without an area, **When** its address is typed, **Then** access is refused.
3. **Given** any role that can add or edit content, **When** the user uploads an image, video or PDF, **Then** it works.

### Edge Cases

- A role is edited by two managers at once: the second save is refused and the current ticks are shown.
- A role is deleted while being assigned: the assignment is refused with a message.
- Two roles with the same name (in either language): refused.
- A role with no ticks: allowed; its users can sign in and see only their own profile.
- A permission is added by a later release: Super Admin has it at once; other roles do not until someone ticks it.
- A user is assigned leads or applications, then loses View: the items stay assigned and the user is no longer offered.
- A manager whose role holds less than another user's: cannot change that user's role, deactivate or delete them.

## Requirements *(mandatory)*

### Areas and actions

| Area | Actions |
| --- | --- |
| Services; Sectors; Articles (with authors and categories); Careers (jobs and departments) | View, Add, Edit, Delete, Publish |
| Page content (page sections, header and footer, legal pages) | View, Edit, Publish |
| Reference lists (offices, questions, testimonials, client logos, credentials) | View, Add, Edit, Delete, Publish |
| Page SEO (per page and site-wide) | View, Edit |
| Redirects | View, Add, Edit, Delete |
| Leads; Job applications | View, Edit, Export, Erase |
| Fee estimator | View, Edit |
| Notification and spam settings; Email delivery; Email and website settings | View, Edit |
| Media library (005, Story 8) | View, Edit, Delete |
| Users | View, Add, Edit, Delete, Activate |
| Roles | View, Add, Edit, Delete |
| Audit log | View, Export |
| System monitoring | View |
| Maintenance mode and site refresh | Control |

Areas are split wherever people could already hold one part without the other, so that converting them adds nothing.

### Functional Requirements

- **FR-001**: Authorised users MUST be able to create, rename, copy, edit and delete roles, each with an Arabic and an
  English name (unique) and an optional description.
- **FR-002**: A role MUST hold a set of ticks from the table above; Add, Edit, Delete, Publish, Export and Erase MUST
  include View of the same area.
- **FR-003**: Every user MUST have exactly one role; individual per-user permissions MUST no longer be settable.
- **FR-004**: A built-in Super Admin role MUST always hold every permission and MUST NOT be editable or deletable; at
  least one active user MUST hold it.
- **FR-005**: Nobody MUST be able to give a role a permission they do not hold, edit a role that holds more than they
  do, edit their own role, or assign, deactivate or delete someone who holds more than they do.
- **FR-006**: Every protected action MUST be checked against the signed-in user's current role at the moment of the
  action, on the server, regardless of what the screen shows.
- **FR-007**: Each action in the system MUST require exactly the tick of its area and kind; no permission outside the
  table MUST grant access ("Manage Content" is removed).
- **FR-008**: Uploading images, videos and PDFs MUST be allowed to anyone holding Add or Edit on any content area.
- **FR-009**: A role that is in use MUST NOT be deletable.
- **FR-010**: Creating, changing, copying and deleting a role, and assigning a role to a user, MUST appear in the Audit
  Log with who, when and what changed.
- **FR-011**: Existing users MUST be converted to roles with unchanged access; the conversion MUST be repeatable without
  effect and MUST report the roles it created and who holds each.
- **FR-012**: Anything that changes what visitors see MUST require Publish in that area: publishing, unpublishing,
  editing or deleting a published item, changing the order of a list, and saving a page section (header and footer and
  legal pages included). Without Publish, new items are drafts and only drafts can be edited (Edit) or deleted (Delete).
  A page preview needs Edit, not Publish.
- **FR-013**: Menus, screens, tabs and buttons MUST be shown only when the role allows their action.
- **FR-014**: The Roles screen and the role choice MUST work in Arabic (right to left) and English and meet the admin's
  accessibility standard, including ticking the grid by keyboard with each box announced by area and action.
- **FR-015**: Roles MUST NOT be able to add new areas or actions; those come with software releases.

### Key Entities

- **Role**: Arabic and English name, description, its permissions, whether it is built in.
- **Permission**: one action in one area, fixed by the software.
- **User**: has exactly one role.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A partner creates a role and gives it to a user in under 3 minutes, without help.
- **SC-002**: For 100% of existing users, the set of allowed actions is the same before and after conversion.
- **SC-003**: Every protected action has an automated check that it is allowed with its tick and refused without it.
- **SC-004**: A role change is enforced on the affected user's very next action.
- **SC-005**: No visible control in the admin answers "you do not have permission" when used.

## Assumptions

- A few roles (under 20) and tens of users; no inheritance between roles and no time-limited access.
- Lists for assigning leads and applications continue to offer the active users whose role can view them.
- The later batches of feature 005 (maintenance, leads, applications, media, history, Arabic) use these permissions.
- The public website and its design are unaffected.
- Two-factor sign-in remains out of scope, as decided for feature 005.
- There is no approval queue: an editor without Publish shares a preview link with someone who has it, who makes the
  change. Page previews do not keep the draft beyond their 30 minutes.
- SEO entries, redirects, estimator pricing and settings have no draft state; their Edit tick is enough to change them.
