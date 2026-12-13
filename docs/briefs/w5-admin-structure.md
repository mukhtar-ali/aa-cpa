# Brief W5: admin structural consistency (dispatched as W5a, then W5b)

Repo: /mnt/e/www/aa-cpa (branch `staging`). W4 (fonts, brand, labels, leftovers, badges) is done and committed before
this runs. Do not touch or revert anything outside `apps/admin/**`.
Node 22 is already on PATH (the relay starts you with it). Do **not** run `source`, `nvm` or `bash -c` wrappers;
headless mode refuses them. Use only these command forms: `pnpm --filter <pkg> test|lint|check-types|build [args]`,
`pnpm exec eslint|tsc|prettier …`, `npx …`, `git status|diff|log|show …`, `ls`, `cat`, `grep`, `find`, `sed`, `head`.
**Do not commit.** Do not start servers (ports 3000–3002 belong to the owner's dev stack). Do not run e2e tests.
Do not add npm dependencies; the shadcn primitives already in `apps/admin/src/components/ui` are enough.

Area: admin. Only `apps/admin/**`. Source: `docs/reviews/admin-consistency-2026-12-10.md` (findings 3, 4, 6, 7, 8, 9).
Behaviour must not change except where this brief says so: same API calls, same query keys, same permissions.

The run prompt says which part to do. Time limit 30 minutes per part. Write the code first, then run the gates.

---

## Part W5a: page chrome and the odd list screens

### A1. One page frame (finding 3)

Every authenticated screen uses the same frame: `<Header fixed>`, then `<Main>`, then `<PageHeader>` (an `<h1>`,
`text-2xl`), with the screen's primary action and Refresh at the top right inside `PageHeader`. `PageShell` already
does this; use it where it fits.

- **Redirects** (`apps/admin/src/features/redirects/index.tsx:148-179`): replace the raw `<h2>` + icon with
  `PageHeader` (`<h1>`); the "Add redirect" button and import/export actions go in its action slot.
- **Settings** (`features/settings/index.tsx:56`) and **User** (`features/user/index.tsx:40`): `<Header fixed>`
  like the rest. Keep the left `SidebarNav`.
- **Monitoring** (`routes/_authenticated/monitoring/…` and `features/monitoring/**`): `<Header fixed>`; move the
  `TopNav` tabs into the page as `<Tabs>` below `PageHeader` (as Dashboard does), keeping the same routes/links.
  Replace the Performance tab's `window.location.reload()` Refresh with React Query `invalidateQueries` for that
  tab's queries (Dashboard's Refresh shows the pattern), and give Analytics and Errors the same Refresh button.

### A2. Redirects list (finding 4.3)

- Search filters as you type (debounced 300 ms, like News/Users) instead of needing the Search button; remove the
  button. Keep the query parameter the API already takes.
- Loading: `TableSkeleton` instead of "Loading redirects...". Empty: `EmptyState`. Load failure: `LoadError` with
  Retry.
- Pagination: `ServerSidePagination` if the API pages; if it returns everything, keep it unpaged and say so.
- Physical classes in this file (`mr-2`, `left-2.5`, `pl-8`) become logical (`me-2`, `start-2.5`, `ps-8`); the search
  icon must not overlap the text in RTL.

### A3. Errors list in Monitoring (finding 4.4)

`features/monitoring/components/errors-dashboard.tsx:118-158` builds a table out of `grid-cols-12` `<div>`s with
clickable rows. Use the `Table` primitives (`<Table>`, `<TableHeader>`, `<TableRow>`, `<TableCell>`); the row's
action becomes a real `<button>` or link in the first cell (keyboard reachable, named after the error). Replace the
custom Previous/Next pager with `ServerSidePagination` if the data is paged server-side; otherwise the shared
`pagination.tsx`.
`metric-card.tsx:31-55`: the hand-made pill becomes `<Badge>` with the matching variant.

### A4. ResourceManager actions (finding 4.5)

`apps/admin/src/components/cms/form/ResourceManager.tsx` (Services, Sectors, Authors, Article categories, Job
departments):
- "Add <noun>" moves to the top right of the list (same row as the list's heading/search), not below the tabs.
- Add and Edit open the existing form in a `<Dialog>` (or `<Sheet>` if the form is long; pick one for all five
  screens) instead of an inline card above the list. Unsaved-changes guarding and validation stay as they are.
- The Delete button gets the destructive look (`variant="ghost"` with `text-destructive`, as Redirects does).
- Empty list: `EmptyState`.

### Gates for W5a

1. `pnpm --filter @repo/admin test`
2. `pnpm --filter @repo/admin check-types`
3. `pnpm exec eslint` on the changed files only

---

## Part W5b: controls, feedback states, names, widths, RTL

### B1. Native selects (finding 4.2)

Replace every native `<select>` with the shadcn `Select` (or the existing `select-dropdown.tsx` wrapper if it fits):
`components/assignee-select.tsx`, `components/cms/form/FieldsForm.tsx`,
`features/careers/components/applications-list.tsx`, `features/careers/components/applications-toolbar.tsx`,
`features/leads/components/lead-row.tsx`, `features/leads/index.tsx`, `features/settings/appearance/appearance-form.tsx`.
Each keeps its label (visible or `aria-label`), its value/onChange contract, and works with react-hook-form where it
did. Tests that used `selectOptions` move to opening the Select and choosing the option.

Leads (`features/leads/index.tsx:69-131`) also: `EmptyState` for the dashed `<p>` empty box, and the shared
pagination component instead of the custom centred pager.

### B2. Feedback states (finding 6)

- Empty lists use `EmptyState` (Leads, ResourceManager if not done in W5a, Redirects if not done, Monitoring).
- A failed load shows `LoadError` with Retry (the query's `refetch`) instead of a bare `<Alert variant="destructive">`.
  `grep -rn 'variant="destructive"\|variant=.destructive.' apps/admin/src/features` lists the candidates; change those
  that report a failed *load*. Leave alerts that report a failed *action* (save/delete) as they are.

### B3. Names and casing (finding 7)

- Sentence case for all sidebar items, page titles and tab names (`Email settings`, `SEO settings`,
  `Notifications & retention`, `Spam & bot protection`, …); keep proper nouns and acronyms.
- The sidebar item and the page title say the same thing: `System settings` → page title `System settings`, and fix
  its description to what the page actually contains. `SEO settings` → sub-nav items `SEO defaults` / `Tracking`
  stay, but the sidebar groups them under one name the page also uses. `Careers & Jobs` in the sidebar → `Careers`.
- Content pages: `Home page`, `About page`, `Contact page` (all with "page"). The listing-page tab is called
  `Listing page` everywhere (Careers' `Page Settings` tab too).
- The sidebar data lives in `apps/admin/src/components/layout/data/sidebar-data.ts`; page titles come from each
  feature's `PageHeader` and `usePageTitle`. Update tests that assert the old strings.

### B4. Form widths (finding 8)

Form tabs use `max-w-3xl` everywhere (Services, News, Careers: Page settings and SEO, and any other tab that sets a
`max-w-*`). Tables stay full width.

### B5. Logical direction classes (finding 9)

In `apps/admin/src` (not `components/ui`, which is vendored shadcn): `mr-*`/`ml-*` → `me-*`/`ms-*`, `pl-*`/`pr-*` →
`ps-*`/`pe-*`, `left-*`/`right-*` → `start-*`/`end-*`, `text-left`/`text-right` → `text-start`/`text-end`,
`space-x-*` → `gap-*` on a flex container (check the container is flex or grid first). Leave classes that are
intentionally physical (icons that must not flip, chart axes) and list them in the report. Start with the files the
report names (`redirects/index.tsx` if not done, `settings/index.tsx:66`, `user/index.tsx:50`,
`analytics-dashboard.tsx:92-101`, `errors-dashboard.tsx:151`, `config-drawer.tsx:148`), then the rest
(`grep -rnE '\b(mr|ml|pl|pr)-[0-9]|\b(left|right)-[0-9]|text-(left|right)\b|space-x-' apps/admin/src --include=*.tsx`).

### Gates for W5b

1. `pnpm --filter @repo/admin test`
2. `pnpm --filter @repo/admin check-types`
3. `pnpm exec eslint` on the changed files only
4. The grep in B5 — paste what remains and why

---

## Report (each part)

List each changed file with one line on why, then the gate results (including any not run) and anything not done or
left on purpose. Do not commit.
