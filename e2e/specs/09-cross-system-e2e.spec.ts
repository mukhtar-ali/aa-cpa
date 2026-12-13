import { test, expect } from '@playwright/test';
import { ADMIN_URL, WEB_URL, loginAsAdmin } from '../fixtures/test-helpers';

test.describe('Module 9: Admin and website together', () => {
  test('TC-E2E-01: an article published in the admin appears on the site, and a quote request reaches the inquiries', async ({ page }) => {
    test.setTimeout(150 * 1000);
    const stamp = Date.now().toString().slice(-6);
    const titleAr = `تحديث الاستشارات ${stamp}`;
    const titleEn = `Advisory update ${stamp}`;
    const slug = `advisory-update-${stamp}`;

    // 1. The editor publishes an article.
    await loginAsAdmin(page);
    await page.goto(`${ADMIN_URL}/news`);
    await page.getByRole('button', { name: /add article|add news/i }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByRole('tab', { name: 'EN' }).click();
    await dialog.locator('input[name="title.en"]').fill(titleEn);
    await dialog.getByRole('tab', { name: 'AR' }).click();
    await dialog.locator('input[name="title.ar"]').fill(titleAr);
    await dialog.locator('input[placeholder*="auto-generated"]').fill(slug);
    const publish = dialog.getByRole('switch', { name: 'Published' });
    if ((await publish.getAttribute('aria-checked')) === 'false') await publish.click();
    await dialog.locator('button[type="submit"]').click();
    await expect(dialog).not.toBeVisible({ timeout: 12000 });

    // 2. A visitor reads it (pages refresh within about half a minute).
    await expect(async () => {
      const res = await page.goto(`${WEB_URL}/en/articles/${slug}`);
      expect(res?.status()).toBe(200);
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(titleEn);
    }).toPass({ timeout: 60 * 1000, intervals: [2000, 5000] });

    // 3. The visitor asks for a quote from the header.
    const name = `Client ${stamp}`;
    await page.locator('header').getByRole('link', { name: /quote/i }).click();
    const quote = page.getByRole('dialog', { name: /quote/i });
    await page.waitForTimeout(3500); // the API's guard rejects forms submitted in under 3 seconds
    await quote.getByLabel(/full name/i).fill(name);
    await quote.getByLabel(/mobile/i).fill('0555346560');
    await quote.getByLabel(/^email/i).fill(`client.${stamp}@example.com`);
    await quote.getByLabel(/service you need/i).selectOption({ index: 1 });
    await quote.getByRole('checkbox').check();
    await quote.getByRole('button', { name: /send request/i }).click();
    await expect(quote.getByRole('status')).toBeVisible();

    // 4. It is in the admin's inquiries, with the service.
    await page.goto(`${ADMIN_URL}/leads`);
    await page.getByLabel('Search inquiries').fill(name);
    const row = page.locator('[data-testid^="lead-row-"]').filter({ hasText: name });
    await expect(row).toContainText('Quote request');
    await expect(row).toContainText('Service:');
  });
});
