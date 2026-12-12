import AxeBuilder from '@axe-core/playwright';
import { test, expect, type Page } from '@playwright/test';
import { ADMIN_URL, loginAsAdmin } from '../fixtures/test-helpers';

/**
 * Feature 005, quickstart Q4 (Story 4): maintenance mode and "Refresh public site" from the admin, seen on the website.
 * Needs the web app on WEB_BASE_URL sharing PREVIEW_SECRET and WEB_REVALIDATE_SECRET with the API. The last check also
 * needs a second account without the system permission (E2E_LIMITED_EMAIL / E2E_LIMITED_PASSWORD).
 */
const WEB_URL = process.env.WEB_BASE_URL ?? 'http://localhost:3000';
const API_URL = process.env.API_BASE_URL ?? 'http://localhost:3001';
const LIMITED_EMAIL = process.env.E2E_LIMITED_EMAIL;
const LIMITED_PASSWORD = process.env.E2E_LIMITED_PASSWORD;
const MESSAGE = `Back on Sunday ${Date.now().toString(36)}`;

const toggle = (page: Page) => page.getByRole('switch', { name: 'Show the maintenance page to visitors' });
const seriousViolations = async (page: Page) => {
  const { violations } = await new AxeBuilder({ page }).include('form').analyze();
  return violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => `${v.id}: ${v.nodes[0]?.target}`);
};
const openSystem = async (page: Page) => {
  await loginAsAdmin(page);
  await page.goto(`${ADMIN_URL}/settings/system`);
  await expect(toggle(page)).toBeVisible();
};
const bearer = async (page: Page) => ({ Authorization: `Bearer ${await page.evaluate(() => localStorage.getItem('admin_access_token'))}` });
/** The website notices a change within a minute (it asks the API every half minute). */
const webStatus = (page: Page, status: number, timeout = 60_000) =>
  expect.poll(async () => (await page.request.get(`${WEB_URL}/en/about`)).status(), { timeout, intervals: [2000] }).toBe(status);

test.describe('Module 19: Maintenance and site refresh (feature 005, Q4)', () => {
  test.describe.configure({ mode: 'serial' });
  test.setTimeout(240_000);

  test('switching it on asks first, then visitors get the maintenance page with the message', async ({ page, browser }) => {
    await openSystem(page);
    await webStatus(page, 200);
    await toggle(page).click();
    await page.getByLabel('Message in English (optional)').fill(MESSAGE);
    await page.getByRole('button', { name: 'Save', exact: true }).click();
    const confirm = page.getByRole('alertdialog');
    await expect(confirm).toContainText('Close the website?');
    await confirm.getByRole('button', { name: 'Switch maintenance on' }).click();
    await expect(confirm).toBeHidden();
    expect(await seriousViolations(page)).toEqual([]);

    await webStatus(page, 503);
    const visitor = await (await browser.newContext()).newPage();
    await visitor.goto(`${WEB_URL}/en/about`);
    await expect(visitor.getByText(MESSAGE)).toBeVisible();
    expect((await visitor.request.get(`${WEB_URL}/api/health`)).status()).toBe(200);

    // A cookie anyone can set does not open the site; a preview link signed by the API does.
    await visitor.context().addCookies([{ name: 'cpa_preview', value: '1', url: WEB_URL }]);
    expect((await visitor.goto(`${WEB_URL}/en/about`))?.status()).toBe(503);
    const issued = await page.request.post(`${API_URL}/api/preview/token`, { headers: await bearer(page), data: { kind: 'page', key: 'about' } });
    expect(issued.ok()).toBeTruthy();
    const { token } = (await issued.json()) as { token: string };
    const preview = await visitor.goto(`${WEB_URL}/api/preview?token=${encodeURIComponent(token)}&path=/en/about`);
    expect(preview?.status()).toBe(200);
    await expect(visitor.getByText(MESSAGE)).toHaveCount(0);
    await visitor.context().close();
  });

  test('switching it off opens the website, and an end time opens it by itself', async ({ page }) => {
    await openSystem(page);
    await toggle(page).click();
    await page.getByRole('button', { name: 'Save', exact: true }).click();
    await webStatus(page, 200);

    await expect(toggle(page)).not.toBeChecked();
    await toggle(page).click();
    // Two minutes ahead, in the browser's local time, as the field holds it.
    const ends = await page.evaluate(() => {
      const date = new Date(Date.now() + 120_000);
      return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
    });
    await page.getByLabel('Ends at (optional)').fill(ends);
    await page.getByRole('button', { name: 'Save', exact: true }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Switch maintenance on' }).click();
    await webStatus(page, 503);
    await webStatus(page, 200, 150_000);
    await page.reload();
    await expect(page.getByRole('status').filter({ hasText: 'Ended at' })).toBeVisible();
    await expect(toggle(page)).not.toBeChecked();
  });

  test('refresh reports success, both actions are in the Audit Log, and the screen reads right to left', async ({ page }) => {
    await openSystem(page);
    await page.getByRole('button', { name: 'Refresh public site' }).click();
    await expect(page.getByText('The website has been refreshed')).toBeVisible({ timeout: 20_000 });
    const audit = await page.request.get(`${API_URL}/api/admin/audit`, { headers: await bearer(page) });
    const actions = JSON.stringify(await audit.json());
    for (const action of ['system.maintenance_on', 'system.maintenance_off', 'system.refresh']) expect(actions).toContain(action);

    await page.evaluate(() => (document.cookie = 'dir=rtl; path=/'));
    await page.reload();
    await expect(page.getByRole('heading', { name: 'وضع الصيانة' })).toBeVisible();
    expect(await seriousViolations(page)).toEqual([]);
    await page.evaluate(() => (document.cookie = 'dir=ltr; path=/'));
  });

  test('a user without the permission sees neither control and is refused', async ({ page }) => {
    test.skip(!LIMITED_EMAIL || !LIMITED_PASSWORD, 'Set E2E_LIMITED_EMAIL and E2E_LIMITED_PASSWORD (a second account).');
    await loginAsAdmin(page, LIMITED_EMAIL!, LIMITED_PASSWORD!);
    await page.goto(`${ADMIN_URL}/settings/system`);
    await expect(page).toHaveURL(/\/403/);
    await expect(page.locator('[data-sidebar="sidebar"]').getByRole('link', { name: 'Maintenance & refresh' })).toHaveCount(0);
    const headers = await bearer(page);
    expect((await page.request.put(`${API_URL}/api/admin/system/maintenance`, { headers, data: { enabled: true } })).status()).toBe(403);
    expect((await page.request.get(`${API_URL}/api/admin/sections/system-settings`, { headers })).status()).toBe(403);
  });
});
