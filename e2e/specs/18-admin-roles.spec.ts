import AxeBuilder from '@axe-core/playwright';
import { test, expect, type Page } from '@playwright/test';
import { ADMIN_URL, loginAsAdmin, useAdminLanguage } from '../fixtures/test-helpers';

/**
 * Feature 006, quickstart Q2, Q3, Q5 and Q6: define a role, give it to a user, and see that the user's admin shows only
 * what the role allows. Needs a second account that exists already (E2E_LIMITED_EMAIL / E2E_LIMITED_PASSWORD): the
 * test changes its role. The API e2e specs (admin-roles, publish-rule, route-permissions) cover the server's rules.
 */
const LIMITED_EMAIL = process.env.E2E_LIMITED_EMAIL;
const LIMITED_PASSWORD = process.env.E2E_LIMITED_PASSWORD;

const stamp = Date.now().toString(36);
const ROLE = { ar: `محرر الخدمات ${stamp}`, en: `Services editor ${stamp}` };

const seriousViolations = async (page: Page, include?: string) => {
  // Colours read while a dialog is still fading in come out lighter than they end up.
  await page.evaluate(() => Promise.all(document.getAnimations().filter((a) => a.effect?.getTiming().iterations !== Infinity).map((a) => a.finished)));
  const builder = new AxeBuilder({ page });
  if (include) builder.include(include);
  const { violations } = await builder.analyze();
  return violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => `${v.id}: ${v.nodes[0]?.target}`);
};
const box = (page: Page, permission: string) => page.locator(`[data-permission="admin_portal.${permission}"]`);

test.describe('Module 18: Roles and permissions (feature 006)', () => {
  test.describe.configure({ mode: 'serial' });
  test.skip(!LIMITED_EMAIL || !LIMITED_PASSWORD, 'Set E2E_LIMITED_EMAIL and E2E_LIMITED_PASSWORD (a second account).');

  test('Q2: create a role by ticking boxes; View comes with the other ticks and they are kept', async ({ page }) => {
    await loginAsAdmin(page);
    await page.goto(`${ADMIN_URL}/roles`);
    await page.getByRole('button', { name: 'New role' }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByLabel('Name in Arabic').fill(ROLE.ar);
    await dialog.getByLabel('Name in English').fill(ROLE.en);
    await box(page, 'services.create').click();
    await box(page, 'services.update').click();
    await expect(box(page, 'services.view')).toBeChecked();
    await expect(box(page, 'services.publish')).not.toBeChecked();
    expect(await seriousViolations(page, '[role="dialog"]')).toEqual([]);
    await dialog.getByRole('button', { name: 'Save role' }).click();
    await expect(dialog).toBeHidden();

    await page.getByRole('button', { name: `Edit: ${ROLE.en}` }).click();
    for (const permission of ['services.view', 'services.create', 'services.update']) await expect(box(page, permission)).toBeChecked();
  });

  test('Q3: give the role to a user', async ({ page }) => {
    await loginAsAdmin(page);
    await page.goto(`${ADMIN_URL}/users`);
    const row = page.getByRole('row').filter({ hasText: LIMITED_EMAIL! });
    await row.getByRole('button', { name: 'Open user actions menu' }).click();
    await page.getByRole('menuitem', { name: 'Change role' }).click();
    await page.getByRole('dialog').getByRole('combobox').click();
    await page.getByRole('option', { name: ROLE.en }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Save' }).click();
    await expect(row).toContainText(ROLE.en);
  });

  test('Q5: that user sees only their area, cannot publish, and is refused elsewhere', async ({ page }) => {
    await loginAsAdmin(page, LIMITED_EMAIL!, LIMITED_PASSWORD!);
    const sidebar = page.locator('[data-sidebar="sidebar"]').first();
    await expect(sidebar.getByRole('link', { name: 'Services' })).toBeVisible();
    for (const name of ['Users', 'Roles', 'Sectors', 'Inquiries', 'Audit log']) {
      await expect(sidebar.getByRole('link', { name, exact: true })).toHaveCount(0);
    }
    for (const path of ['users', 'roles', 'leads', 'redirects', 'audit']) {
      await page.goto(`${ADMIN_URL}/${path}`);
      await expect(page).toHaveURL(/\/403/);
    }

    await page.goto(`${ADMIN_URL}/services`);
    await expect(page.getByTestId('add-admin-services')).toBeVisible();
    await expect(page.getByTestId('reorder-admin-services')).toHaveCount(0);
    await expect(page.getByRole('tab', { name: 'SEO' })).toHaveCount(0);
    await expect(page.getByRole('tab', { name: 'Listing page' })).toHaveCount(0);

    await page.getByTestId('add-admin-services').click();
    await expect(page.getByTestId('publish-note-draft')).toBeVisible();
    await expect(page.getByRole('dialog').getByRole('switch', { name: 'Published' })).toHaveCount(0);
    await expect(page.getByTestId('save-admin-services')).toBeVisible();
    expect(await seriousViolations(page, '[role="dialog"]')).toEqual([]);
  });

  test('Q6: the Roles screen reads right to left and the grid works from the keyboard', async ({ page }) => {
    await loginAsAdmin(page);
    // Leave the open screen first: on seeing the new language it reloads itself, which cuts off the next navigation.
    await page.goto('about:blank');
    await useAdminLanguage(page, 'ar');
    await page.goto(`${ADMIN_URL}/roles`);
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    await page.getByRole('button', { name: 'دور جديد' }).click();

    const add = box(page, 'news.create');
    await expect(add).toHaveAttribute('aria-label', 'المقالات: إضافة');
    await add.focus();
    await page.keyboard.press('Space');
    await expect(add).toBeChecked();
    await expect(box(page, 'news.view')).toBeChecked();
    expect(await seriousViolations(page, '[role="dialog"]')).toEqual([]);
  });
});
