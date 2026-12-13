import { test, expect, type Page } from '@playwright/test';
import { ADMIN_URL, WEB_URL, loginAsAdmin, saveSection } from '../fixtures/test-helpers';

/**
 * Feature 005 quickstart Q8 (Story 9): save the Privacy Policy twice, compare the versions, restore the first and see it
 * on the public site. The estimator pricing, the 50-version limit and refusals are covered by admin-revisions.e2e-spec.ts.
 */
async function openPrivacy(page: Page) {
  await page.goto(`${ADMIN_URL}/site-content`);
  await page.getByRole('tab', { name: 'Legal pages' }).click();
  const form = page.getByTestId('section-form-legal-privacy');
  await expect(form).toBeVisible();
  // The title, Arabic first: required to save, and empty in a bare database.
  const arabic = form.getByRole('textbox', { name: /title/i }).first();
  if (!(await arabic.inputValue())) await arabic.fill('سياسة الخصوصية');
  await form.getByRole('tab', { name: /english/i }).first().click();
  return { form, title: form.getByRole('textbox', { name: /title/i }).first() };
}

test.describe('Module 21: Revision history (feature 005, Q8)', () => {
  test('compare two versions and restore the earlier one', async ({ page, browser }) => {
    // Waiting for the website to refresh takes longer than the default.
    test.setTimeout(240_000);
    await loginAsAdmin(page);
    const { form, title } = await openPrivacy(page);
    const version = form.getByRole('textbox', { name: /^Version/ });
    if (!(await version.inputValue())) await version.fill('1');
    const original = await title.inputValue();
    const marker = Date.now();
    const first = `Privacy first ${marker}`;
    const second = `Privacy second ${marker}`;
    const visitor = await (await browser.newContext()).newPage();
    const onWebsite = (text: string) =>
      expect(async () => {
        await visitor.goto(`${WEB_URL}/en/privacy`);
        await expect(visitor.getByRole('heading', { name: text })).toBeVisible({ timeout: 1000 });
      }).toPass({ timeout: 90_000 });

    await title.fill(first);
    await saveSection(page, 'legal-privacy');
    await title.fill(second);
    await saveSection(page, 'legal-privacy');
    await onWebsite(second);

    await form.getByTestId('history-legal-privacy').click();
    const history = page.getByRole('dialog', { name: 'Saved versions' });
    const boxes = history.getByRole('checkbox');
    await boxes.nth(0).click();
    await boxes.nth(1).click();
    await expect(history.locator('del').filter({ hasText: 'first' }).first()).toBeVisible();
    await expect(history.locator('ins').filter({ hasText: 'second' }).first()).toBeVisible();

    // The second row is the save before the current one.
    await history.getByRole('button', { name: /^Restore the version of/ }).first().click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Restore' }).click();
    await expect(page.getByText('Version restored.')).toBeVisible();
    await expect(title).toHaveValue(first);
    await onWebsite(first);

    // The restore is itself a new version.
    await form.getByTestId('history-legal-privacy').click();
    await expect(history.getByRole('listitem').first()).toContainText('Restored from');
    await page.keyboard.press('Escape');

    await title.fill(original);
    await saveSection(page, 'legal-privacy');
    await visitor.context().close();
  });
});
