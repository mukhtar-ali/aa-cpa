# Brief W6: one page-SEO form, SEO tabs everywhere, current page keys

Repo: `/mnt/e/www/aa-cpa/.worktrees/w6-admin-seo`, branch `w6-admin-seo` (from `staging` at `ca7d6e6`). Work only in
this folder. Never touch `/mnt/e/www/aa-cpa` itself: feature 005 is being built there.
Node 22 is already on PATH (the relay starts you with it). Do **not** run `source`, `nvm` or `bash -c` wrappers;
headless mode refuses them. Use only these command forms: `pnpm --filter <pkg> test|lint|check-types [args]`,
`pnpm exec eslint|tsc|prettier …`, `npx …`, `git status|diff|log|show …`, `ls`, `cat`, `grep`, `find`, `sed`, `head`.
**Do not commit.** Do not start servers. Do not run e2e tests. No build needed.

Area: `packages/shared/src/enums/common.enum.ts`, `apps/api/src/news/news.controller.ts` (one line), `apps/admin/src/**`
(not `components/ui`). Source: the SEO coverage review of 2026-12-12, verified by Claude.

Time limit 30 minutes. At about 20 minutes stop and run the gates.

## Facts (checked; don't re-investigate)

- The API and the website already support page SEO for all 10 page keys: `home`, `about`, `services`, `sectors`,
  `articles`, `careers`, `contact`, `privacy`, `terms`, `accessibility`. Stored in the `seo` table by `pageKey`.
- `apps/api/src/seo/page-seo.ts` maps the old key `news` to `articles` and reads both rows. **Keep that file as it is**:
  old data may still be stored under `news`.
- Two components both named `PageSeoForm`:
  - `apps/admin/src/components/page-seo-form.tsx` (cut-down; used by Home, About, Contact, News, Careers tabs): no
    snippet preview, no noindex switch, one-line meta description, no length hint, opens in English.
  - `apps/admin/src/features/settings/seo/page-seo-form.tsx` (full; Settings → SEO settings only): page selector over
    `PAGE_KEYS`, `SearchSnippetPreview`, noindex `Switch`, `Textarea` description, length hint, opens in Arabic.
- `SeoPage` in `packages/shared/src/enums/common.enum.ts:39-46` has `Projects` (unused anywhere) and `News`, and lacks
  six keys. Users: admin Home/About/Contact/News/Careers, `apps/api/src/news/news.controller.ts:72` (`SeoPage.News`),
  `apps/api/src/careers/careers.controller.ts:101`, `packages/shared/src/utils/seo_page_key_utils.ts`.
- Service detail SEO: the DB column `Service.ogImage`, the shared schema, the API create/update services and the
  mapper all handle `ogImage` already. Only the admin field is missing (`apps/admin/src/features/content/fields.ts`,
  `serviceFields`).

## Tasks

1. **Enum.** `SeoPage` becomes exactly: `Home='home'`, `About='about'`, `Services='services'`, `Sectors='sectors'`,
   `Articles='articles'`, `Careers='careers'`, `Contact='contact'`, `Privacy='privacy'`, `Terms='terms'`,
   `Accessibility='accessibility'`. Remove `Projects` and `News`. Fix every user (`SeoPage.News` → `SeoPage.Articles`,
   including `news.controller.ts:72`). Do **not** change `ListingHeroPage` or `SeoDynamicPage`: `news-hero` is a stored
   row name.
2. **One form.** Keep a single `PageSeoForm` in `apps/admin/src/components/page-seo-form.tsx`, built from the **full**
   form, with an optional prop `pageKey?: SeoPage`:
   - no `pageKey`: render the page selector, exactly as Settings → SEO settings does today;
   - with `pageKey`: no selector; same full form (snippet preview with that page's slug, noindex, `Textarea`
     description, length hint, canonical URL, Open Graph image URL) plus the existing note "Leave a field empty to use
     the site-wide default from Settings → SEO settings."
   - Opens in Arabic. Keep `useUnsavedChanges`, `LoadError`, skeletons, reset-on-load and the save button behaviour.
   - Build `PAGE_KEYS` from `SeoPage` (key, bilingual label, slug as today) and export it from the shared component.
   - Delete `features/settings/seo/page-seo-form.tsx`; Settings → SEO uses `<PageSeoForm />`. Fix imports.
   - The Open Graph image stays a URL box (the page SEO schema accepts only a URL).
3. **SEO tabs.**
   - Services and Sectors: add a last tab `value='seo'` labelled `SEO` with
     `<TabsContent keepMounted value='seo' className='mt-4 max-w-3xl'><PageSeoForm pageKey={SeoPage.Services} /></TabsContent>`
     (`SeoPage.Sectors` for Sectors), same as Home.
   - Site content → Legal pages (`features/site-content/index.tsx`, `LEGAL`): add the matching `seoKey`
     (`SeoPage.Privacy`, `Terms`, `Accessibility`) to each entry. Inside each legal tab, below the `SectionEditor`,
     add a `Separator`, a heading `<h3 className='text-sm font-medium'>SEO</h3>` and `<PageSeoForm pageKey={page.seoKey} />`.
   - News (Articles) tab uses `SeoPage.Articles`.
4. **Service share image.** In `serviceFields`, after the `seoFields` spread, add
   `image('ogImage', 'Social sharing image', { nullable: true, help: '1200×630. If empty, the page header image is used.' })`
   (check the `image` helper's option names in `fields.ts` and follow them; drop `help` if the helper has no such option).

## Tests

- Update unit tests that import either form or assert its text. Add `components/page-seo-form.spec.tsx` covering:
  with `pageKey` there is no page selector and the noindex switch and snippet preview render; without `pageKey` the
  selector lists 10 pages.
- Shared: update any test that lists `SeoPage` values.

## Gates (foreground, in order; paste the summary lines)

1. `pnpm --filter @repo/shared test`
2. `pnpm --filter @repo/admin test -- --maxWorkers=2`
3. `pnpm --filter @repo/admin check-types`
4. `pnpm --filter @repo/api check-types`
5. `pnpm exec eslint` on the changed admin files only
6. `grep -rn "SeoPage.News\|SeoPage.Projects" apps packages --include=*.ts --include=*.tsx` (exclude `node_modules`
   and `dist`): must be empty

## Report

Files changed, each task done or not, the gate summary lines, and anything you skipped and why.
