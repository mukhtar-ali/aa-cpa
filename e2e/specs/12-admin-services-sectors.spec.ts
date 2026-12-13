import { test, expect } from '@playwright/test';
import { ADMIN_URL, loginAsAdmin } from '../fixtures/test-helpers';

test.describe('Module 12: Admin services and sectors', () => {
  test.beforeEach(async ({ page }) => {
    await loginAsAdmin(page);
  });

  test('TC-SRV-01: the services page lists the services and offers to add one', async ({ page }) => {
    await page.goto(`${ADMIN_URL}/services`);
    await expect(page.getByRole('heading', { name: 'Services', level: 1 })).toBeVisible();
    await expect(page.getByTestId('add-admin-services')).toBeVisible();
    await expect(page.getByTestId('resource-admin-services').getByRole('button', { name: /^Edit / }).first()).toBeVisible();
  });

  test('TC-SRV-02: a new service without its required fields is not saved', async ({ page }) => {
    await page.goto(`${ADMIN_URL}/services`);
    await page.getByTestId('add-admin-services').click();
    let sent = false;
    page.on('request', (req) => {
      if (req.method() === 'POST' && req.url().includes('/api/admin/services')) sent = true;
    });
    await page.getByTestId('save-admin-services').click();
    await expect(page.getByRole('alert').first()).toBeVisible();
    expect(sent).toBe(false);
  });

  test('TC-SEC-01: the sectors page lists the sectors and offers to add one', async ({ page }) => {
    await page.goto(`${ADMIN_URL}/sectors`);
    await expect(page.getByRole('heading', { name: 'Sectors', level: 1 })).toBeVisible();
    await expect(page.getByTestId('add-admin-sectors')).toBeVisible();
  });
});
