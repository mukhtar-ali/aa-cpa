import { test, expect, type APIRequestContext, type Page } from '@playwright/test';
import { ADMIN_URL, API_URL, fillBilingual, loginAsAdmin, saveSection } from '../fixtures/test-helpers';

// Page content editors: what an editor saves is what the public API answers, in both languages.
async function editHeroTitle(page: Page, request: APIRequestContext, route: string, type: string, apiPath: string, tab?: string) {
  await page.goto(`${ADMIN_URL}${route}`);
  if (tab) await page.getByRole('tab', { name: tab }).click();
  const stamp = Date.now().toString().slice(-6);
  const ar = `عنوان تجريبي ${stamp}`;
  const en = `Edited title ${stamp}`;
  await expect(page.getByTestId(`section-form-${type}`)).toBeVisible();
  await fillBilingual(page, 'hero-title', ar, en);
  await saveSection(page, type);

  for (const [lang, title] of [['ar', ar], ['en', en]]) {
    const res = await request.get(`${API_URL}${apiPath}?lang=${lang}`);
    expect(res.ok()).toBeTruthy();
    expect((await res.json()).hero.title).toBe(title);
  }

  await page.reload();
  if (tab) await page.getByRole('tab', { name: tab }).click();
  await expect(page.getByTestId('hero-title-input-ar')).toHaveValue(ar);
}

test.describe('Module 7: Admin page content', () => {
  test.beforeEach(async ({ page }) => {
    await loginAsAdmin(page);
  });

  test('TC-CMS-01: About page header saves in both languages and persists', async ({ page, request }) => {
    await editHeroTitle(page, request, '/about-page', 'page-about', '/api/pages/about');
  });

  test('TC-CMS-02: Contact page header saves in both languages and persists', async ({ page, request }) => {
    await editHeroTitle(page, request, '/contact-page', 'page-contact', '/api/pages/contact');
  });

  test('TC-CMS-03: Careers page settings save in both languages and persist', async ({ page, request }) => {
    await editHeroTitle(page, request, '/careers', 'page-careers', '/api/pages/careers', 'Page Settings');
  });
});
