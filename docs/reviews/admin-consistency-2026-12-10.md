<!-- Copied 2026-12-10 from the antigravity session that produced it. Verified by Claude against the code on 2026-12-10: the
     font fallback, orange primary, "Admin Panel" branding, tutorial code block, unlabelled Redirects icon buttons, native
     selects and badge drift are real. Severity of finding 1 lowered to P1: the admin CSP does not block Google Fonts, so
     staff only see the serif fallback when Google is unreachable. Fixes: briefs W4 and W5 in docs/briefs/. -->

# AA-CPA Admin Panel — UI/UX Consistency Audit

**Scope:** `apps/admin` (`http://localhost:3002`, Vite + React 19 + shadcn/ui + TanStack Router/Query)  
**Method:** Live Chrome visual & telemetry inspection of public auth/error routes (`/sign-in`, `/forgot-password`, `/404` at 1440 px & 390 px) + full structural/component audit across all 22 authenticated feature modules (`Dashboard`, `Monitoring`, `Leads`, `Users`, `Services`, `Sectors`, `News`, `Article Categories`, `Authors`, `Careers`, `Job Departments`, `Site Content`, `Estimator`, `Home`, `About`, `Contact`, `Redirects`, `Settings`, `User Preferences`).  
*(Note: Authenticated screens were audited via source & component architecture because `E2E_ADMIN_EMAIL`/`E2E_ADMIN_PASSWORD` were not set in the environment; happy to capture authenticated Chrome screens too if you share a dev test login.)*

---

## Executive Verdict

The Admin Panel is functionally rich and clean in its newer `PageShell` / `ResourceManager` modules, **but visibly suffers from "two-generation drift"** — combining leftover `shadcn-admin` starter screens, standalone `Redirects`/`Monitoring` pages, and newer AA-CPA content screens without a unified design contract.

Most urgently:
1. **A CSS quoting bug (`'sans-serif'`) causes the entire Admin UI to render in Times New Roman serif** whenever Google Fonts fails or is offline.
2. **The primary brand color is bright burnt orange (`oklch(0.56 0.224 47)`)** instead of AA-CPA's approved emerald/pine identity (`#238B68` / `#132015`).
3. **Five different list/table/filter/pagination paradigms** and **inconsistent status badge colors** (`Published` is emerald green on some pages and burnt orange on others) break operator muscle memory across modules.

---

## Findings by Severity

### P0 — Visual / Rendering Bug

#### 1. Quoted `'sans-serif'` Fallback Renders the Entire Admin Panel in Times New Roman Serif
- **Where:** [theme.css](../../apps/admin/src/styles/theme.css#L65-L66) and [index.html](../../apps/admin/index.html#L14-L19).
- **Observed in Chrome:** On [sign-in-desktop.png](../../test-results/admin-audit/sign-in-desktop.png), [forgot-password-desktop.png](../../test-results/admin-audit/forgot-password-desktop.png), and [error-404-desktop.png](../../test-results/admin-audit/error-404-desktop.png), computed `fontFamily` is `Inter, "sans-serif"`. Because `'sans-serif'` is wrapped in quotes, CSS treats it as a literal font name instead of the generic sans-serif family — so whenever `fonts.googleapis.com` is blocked, offline, or slow, Chrome falls back to **Times New Roman serif**.
- **Privacy & Consistency Bonus:** Unlike `apps/web` (which self-hosts Almarai locally for PDPL compliance and reliability), `apps/admin` loads fonts from Google CDN (`fonts.googleapis.com`).
- **Fix:** Remove quotes (`--font-inter: 'Inter', system-ui, sans-serif;`) and self-host Inter (and/or Almarai for Arabic inputs) locally in `apps/admin`.

---

### P1 — Major Brand, Layout & Pattern Inconsistencies

#### 2. Brand Identity Clash & Starter Template Leftovers
- **Wrong Primary Color:** [theme.css](../../apps/admin/src/styles/theme.css#L10) sets `--primary` and `--ring` to bright orange (`oklch(0.56 0.224 47)`), visibly clashing with the firm's emerald/pine identity (`#238B68` / `#132015` / `#164C62`).
- **Generic Portal Branding:** Sidebar top bar ([app-title.tsx](../../apps/admin/src/components/layout/app-title.tsx#L28-L29)) and Sign-In ([auth-layout.tsx](../../apps/admin/src/features/auth/auth-layout.tsx#L10)) display plain `"Admin Panel"` / `"Content management"` with no AA-CPA firm mark (even though the firm favicon set is already in `apps/admin/public/images/favicon`).
- **Production Template Leftovers:**
  - [analytics-dashboard.tsx](../../apps/admin/src/features/monitoring/components/analytics-dashboard.tsx#L282-L293) renders a literal developer tutorial code block (`trackFeature('premium_dashboard'...)`) directly inside the live CPA admin screen.
  - Unused starter files still contain `Shadcn-Admin` ([logo.tsx](../../apps/admin/src/assets/logo.tsx#L20)), `NestJS + ShadcnUI` and `/avatars/shadcn.jpg` ([sidebar-data.ts](../../apps/admin/src/components/layout/data/sidebar-data.ts#L38-L45)), and duplicate unused auth components under `features/auth/sign-in/`.

#### 3. Inconsistent Page Chrome, Sticky Header & Heading Hierarchy
| Module | Header Sticky? | Navigation Pattern | Page Title Component | Refresh / Primary Action |
|---|---|---|---|---|
| `PageShell` (Services, Sectors, Leads, Home, About, Contact, Site Content, Estimator, Authors, Categories, Departments) | `<Header fixed>` | `<Tabs>` inside `<Main>` | `<PageHeader>` (`<h1>`, `text-2xl`) | Inside tab body (`ResourceManager` / filter bar) |
| `Dashboard`, `Careers`, `News`, `Users` | `<Header fixed>` | `<Tabs>` inside `<Main>` | `<PageHeader>` (`<h1>`, `text-2xl`) | Top-right inside `<PageHeader>` |
| `Redirects` ([redirects/index.tsx](../../apps/admin/src/features/redirects/index.tsx#L148-L179)) | `<Header fixed>` | Single card | **Raw `<h2>` (`text-2xl sm:text-3xl`) + icon — no `<h1>`!** | Top-right custom flex row |
| `Settings` ([settings/index.tsx](../../apps/admin/src/features/settings/index.tsx#L56)), `User` ([user/index.tsx](../../apps/admin/src/features/user/index.tsx#L40)) | **Non-fixed `<Header>`** + `<Main fixed>` | Left `SidebarNav` | `<PageHeader>` (`<h1>`, `text-2xl`) | Inside child form |
| `Monitoring` ([routes/_authenticated/monitoring/](../../apps/admin/src/routes/_authenticated/monitoring/index.tsx)) | **Non-fixed `<Header>`** | **Unique `<TopNav>` in header** | Performance: in route with `window.location.reload()` button; Analytics & Errors: inside component, no Refresh | Inconsistent across sibling tabs |

- **Fix:** Standardize all pages on `<PageShell>` (or `<Header fixed>` + `<PageHeader>`), fix `Redirects` to use `<PageHeader>` (`<h1>`), replace `Monitoring`'s `window.location.reload()` with React Query invalidation (matching `Dashboard`), and unify `Monitoring`'s sub-navigation & header placement.

#### 4. Five Competing List/Table, Select & Action Paradigms
1. **TanStack `DataTable`** (`News`, `Careers -> Jobs`, `Users`): full toolbar, faceted filters, `TableSkeleton`, `ServerSidePagination`, `...` row menu.
2. **Native HTML `<select>` + `<ul>` list** ([leads/index.tsx](../../apps/admin/src/features/leads/index.tsx#L69-L131)): uses unstyled browser-native `<select>` controls next to shadcn `<Input>`/`<Button>`, custom centered pagination, and raw dashed `<p>` empty state. Native `<select>` also appears in 6 other files (`assignee-select.tsx`, `FieldsForm.tsx`, `applications-list.tsx`, `applications-toolbar.tsx`, `lead-row.tsx`, `appearance-form.tsx`), breaking dark mode and visual uniformity.
3. **Card-wrapped manual `<Table>`** ([redirects/index.tsx](../../apps/admin/src/features/redirects/index.tsx#L181-L341)): requires clicking a `Search` submit button (every other search bar filters live/debounced), shows plain text `"Loading redirects..."` instead of `TableSkeleton`, and renders icon-only Edit/Delete buttons **without `aria-label`** ([lines 286-305](../../apps/admin/src/features/redirects/index.tsx#L286-L305)).
4. **Fake CSS-Grid `<div>` table** ([errors-dashboard.tsx](../../apps/admin/src/features/monitoring/components/errors-dashboard.tsx#L118-L158)): `grid-cols-12` clickable `<div>` rows (no `<Table>` semantics, no keyboard row activation) + another custom `Previous/Next` pager.
5. **Inline-expand `ResourceManager`** ([ResourceManager.tsx](../../apps/admin/src/components/cms/form/ResourceManager.tsx#L118-L176)): places `Add <noun>` below tabs and opens an inline `<Card>` form above the list rather than a top-right `PageHeader` CTA + `<Dialog>`, and styles its Delete icon button identically to Edit (`variant="outline"`, no destructive tint).

#### 5. Status Badge Color Drift (`Published` = Emerald vs. Burnt Orange)
- `News`, `Careers`, `Users`, and `Dashboard -> ContentPipeline` render `Published` / `Active` with `variant="success"` (emerald green, via [publication.ts](../../apps/admin/src/lib/publication.ts#L43-L44)).
- [ResourceManager.tsx](../../apps/admin/src/components/cms/form/ResourceManager.tsx#L163) (`Services`, `Sectors`, `Authors`, `Article Categories`, `Job Departments`) renders `Published` with `variant="default"` (**burnt orange**!), and doesn't use `publicationStatus()` for scheduled items.
- [metric-card.tsx](../../apps/admin/src/features/monitoring/components/metric-card.tsx#L31-L55) hand-rolls a rounded-full `<span>` pill instead of using `<Badge>`.

#### 6. Shared Feedback Components (`EmptyState`, `LoadError`, `TableSkeleton`) Under-Adopted
- `<EmptyState>` is used in only **3** views (`jobs-table`, `news-table`, `users-table`); `Leads`, `ResourceManager`, `Redirects`, and `Monitoring` all hand-roll different empty boxes.
- `<LoadError>` (with Retry button) is used in only **4** forms (`page-seo-form`, `email-settings-form`, `seo-tracking-form`); 15+ screens hand-roll `<Alert variant="destructive">` with no retry button.

---

### P2 — IA Labelling, Form Width & RTL Consistency

#### 7. Navigation & Tab Naming Drift
- **Sidebar vs. Settings page mismatch:**
  - Sidebar says **`System Settings`** → Page title says **`Site Settings`** with stale description *"Manage site-wide contact info, social links, and SEO."* (contact info & social links actually live under `Site Content & References` / `Contact Page`).
  - Sidebar says **`SEO Settings`** & **`Site SEO & Tracking`** → Inner sub-nav says **`SEO Defaults`** & **`Tracking`**.
  - Mixed casing right in the same menu: **`Email delivery`** (sentence case) alongside `Email Settings`, `SEO Settings`, `Notifications & Retention`, `Spam & Bot Protection` (Title Case).
- **Content section naming:** `Home` vs. `About Page` vs. `Contact Page`; `Careers & Jobs` in sidebar vs. `Careers` page title; `Listing page` tab (`News`, `Services`) vs. `Page Settings` tab (`Careers`).
- **Auth screen microcopy drift:** `/sign-in` uses `Sign in` (sentence case) + `admin@example.com`, while `/forgot-password` uses `Forgot Password` (Title Case) + `name@example.com`.

#### 8. Arbitrary Content Width Shifts Across Tabs
- `Services` tabs use `max-w-3xl`, `News` tabs use `max-w-2xl`, and `Careers` mixes **`max-w-3xl`** on `Page Settings` with **`max-w-2xl`** on the adjacent `SEO` tab ([careers/index.tsx](../../apps/admin/src/features/careers/index.tsx#L177-L181)). Standardize form-tab container width (e.g., `max-w-3xl` everywhere).

#### 9. RTL Direction Leaks (Live RTL Switcher in `ConfigDrawer`)
Although `ConfigDrawer` exposes an LTR/RTL switcher and newer components use logical classes, **25+ files** still use physical direction classes (`mr-*`, `ml-*`, `pl-*`, `left-*`, `right-*`, `text-right`, `space-x-*` without `rtl:space-x-reverse`):
- [redirects/index.tsx](../../apps/admin/src/features/redirects/index.tsx#L160-L196) (`mr-2`, `left-2.5`, `pl-8` — search icon overlaps input text in RTL)
- [settings/index.tsx](../../apps/admin/src/features/settings/index.tsx#L66) & [user/index.tsx](../../apps/admin/src/features/user/index.tsx#L50) (`lg:space-x-12` — should be `lg:gap-12`)
- [analytics-dashboard.tsx](../../apps/admin/src/features/monitoring/components/analytics-dashboard.tsx#L92-L101), [errors-dashboard.tsx](../../apps/admin/src/features/monitoring/components/errors-dashboard.tsx#L151), [config-drawer.tsx](../../apps/admin/src/components/config-drawer.tsx#L148), and 15+ dialog/form buttons using `mr-2`/`ml-2` instead of `me-2`/`ms-2`.

---

## Recommended Fix Priority

1. **Quick Wins (High Visual Impact, Low Effort):**
   - Fix `'sans-serif'` -> `sans-serif` (and self-host fonts) in [theme.css](../../apps/admin/src/styles/theme.css#L65-L66) + align `--primary` / `--ring` to AA-CPA Emerald (`#228664` / `#238B68`) and add AA-CPA branding to `AppTitle` & `AuthLayout`.
   - Change `ResourceManager.tsx:163` `Published` badge from `'default'` to `'success'` (or `statusVariant(publicationStatus(item))`).
   - Align Sidebar / Settings labels & casing (`Email Delivery`, `System Settings`, accurate description), remove the developer code block from `analytics-dashboard.tsx`, and delete dead `shadcn` / duplicate auth files.
2. **Structural Consistency Pass:**
   - Migrate `Redirects` onto `<PageShell>` / `<PageHeader>` (`<h1>`), add `aria-label` to Edit/Delete buttons, use `TableSkeleton` + `EmptyState` + `ServerSidePagination` + debounced search.
   - Replace native `<select>` elements (starting with `Leads` and `Careers -> Applications`) with shadcn `<Select>`.
   - Standardize `<Header fixed>`, `<LoadError>`, `<EmptyState>`, `max-w-3xl` form tabs, and replace physical `mr-/ml-/pl-/left-/space-x-` classes with logical `me-/ms-/ps-/start-/gap-`.
