import { test, expect } from '@playwright/test';
import { loginAsAdmin } from '../fixtures/test-helpers';

test.describe('Module 13: Admin Leads, PDPL Data Rights, Outbox & Estimator', () => {
  test.beforeEach(async ({ page }) => {
    await loginAsAdmin(page);
  });

  test('TC-LEAD-01: Navigating to /leads displays the inquiries list, CSV export and the PDPL tools', async ({ page }) => {
    await page.goto('http://localhost:3002/leads');
    await expect(page.getByRole('heading', { name: 'Inquiries' })).toBeVisible();
    await expect(page.getByRole('button', { name: /export csv/i })).toBeVisible();
    await expect(page.getByLabel('Filter by source')).toContainText('Quote request');
    await expect(page.getByTestId('pdpl-export-btn')).toBeVisible();
    await expect(page.getByTestId('pdpl-erase-btn')).toBeVisible();
  });

  test('TC-EST-01: Navigating to /estimator displays the fee estimator and its approval status', async ({ page }) => {
    await page.goto('http://localhost:3002/estimator');
    await expect(page.getByRole('heading', { name: 'Fee Estimator', level: 1 })).toBeVisible();
    await expect(page.getByTestId('section-save-estimator-config')).toBeVisible();
    await expect(page.getByRole('combobox', { name: /approval status/i })).toBeVisible();
  });
});
