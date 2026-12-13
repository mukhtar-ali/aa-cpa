import { test, expect, type Page } from '@playwright/test';
import { ADMIN_URL, WEB_URL, loginAsAdmin } from '../fixtures/test-helpers';

/**
 * Feature 005 quickstart Q3 (Story 3), the browser part: edit a page without saving, preview it on the public site, and
 * check that a private window still shows the saved page and that the link opens in another browser. Expiry and the
 * per-section routes are covered by preview-drafts.e2e-spec.ts.
 */
const PAGES: Array<{ name: string; admin: string; tab?: string; type: string; path: string }> = [
  { name: 'Home', admin: 'home', type: 'page-home', path: '' },
  { name: 'About', admin: 'about-page', type: 'page-about', path: '/about' },
  { name: 'Contact', admin: 'contact-page', type: 'page-contact', path: '/contact' },
  { name: 'Privacy', admin: 'site-content', tab: 'Legal pages', type: 'legal-privacy', path: '/privacy' },
];

async function openEditor(page: Page, target: (typeof PAGES)[number]) {
  await page.goto(`${ADMIN_URL}/${target.admin}`);
  if (target.tab) await page.getByRole('tab', { name: target.tab }).click();
  const form = page.getByTestId(`section-form-${target.type}`);
  await expect(form).toBeVisible();
  return form;
}

test.describe('Module 17: Preview a page before saving (feature 005, Q3)', () => {
  for (const target of PAGES) {
    test(`${target.name}: unsaved text shows in the preview, not to visitors`, async ({ page, browser }) => {
      await loginAsAdmin(page);
      const form = await openEditor(page, target);
      const marker = `Preview ${target.type} ${Date.now()}`;
      // The first English title field of the form is the page's heading.
      await form.getByRole('tab', { name: /english/i }).first().click();
      await form.getByRole('textbox', { name: /title/i }).first().fill(marker);

      const opened = page.context().waitForEvent('page');
      await form.getByTestId('section-preview-en').click();
      const preview = await opened;
      await preview.waitForURL(new RegExp(`/en${target.path}`));
      await expect(preview.getByText(marker).first()).toBeVisible();

      const visitor = await (await browser.newContext()).newPage();
      await visitor.goto(`${WEB_URL}/en${target.path}`);
      await expect(visitor.getByText(marker)).toHaveCount(0);
      await visitor.context().close();
    });
  }

  test('invalid content shows the same errors as Save and opens no preview', async ({ page }) => {
    await loginAsAdmin(page);
    const form = await openEditor(page, PAGES[1]);
    await form.getByRole('textbox', { name: /title/i }).first().fill('');
    const pages = page.context().pages().length;
    await form.getByTestId('section-preview-ar').click();
    await expect(form.getByRole('alert').first()).toBeVisible();
    expect(page.context().pages()).toHaveLength(pages);
  });
});
