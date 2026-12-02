import { test, expect } from '@playwright/test';
import { WEB_URL } from '../fixtures/test-helpers';

// A short smoke pass over the public site from the admin run; the full public journeys are the "web" project.
test.describe('Module 8: Public website', () => {
  test('TC-WEB-01: the root address leads to the English home for an English browser', async ({ page }) => {
    const res = await page.goto(`${WEB_URL}/`);
    expect(res?.status()).toBeLessThan(400);
    expect(page.url()).toContain('/en');
  });

  test('TC-WEB-02: the Arabic home renders right to left', async ({ page }) => {
    await page.goto(`${WEB_URL}/ar`);
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  });

  test('TC-WEB-03: the home page has the header, its services and the latest articles', async ({ page }) => {
    await page.goto(`${WEB_URL}/en`);
    await expect(page.locator('header')).toBeVisible();
    await expect(page.getByRole('tab').first()).toBeVisible();
    await expect(page.locator('main a[href^="/en/articles/"]').first()).toBeVisible();
  });

  test('TC-WEB-04: the About page is accessible and displays content', async ({ page }) => {
    const res = await page.goto(`${WEB_URL}/en/about`);
    expect(res?.status()).toBeLessThan(400);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  });

  test('TC-WEB-05: the Careers page lists open jobs', async ({ page }) => {
    const res = await page.goto(`${WEB_URL}/en/careers`);
    expect(res?.status()).toBeLessThan(400);
    await expect(page.locator('main a[href^="/en/careers/"]').first()).toBeVisible();
  });
});
