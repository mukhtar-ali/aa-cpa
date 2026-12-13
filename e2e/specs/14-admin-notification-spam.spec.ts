import { test, expect } from '@playwright/test';
import { ADMIN_URL, loginAsAdmin, saveSection } from '../fixtures/test-helpers';

test.describe('Module 14: Notification and bot protection settings', () => {
  test.beforeEach(async ({ page }) => {
    await loginAsAdmin(page);
  });

  test('TC-NOTIF-01: the inbox for inquiries is loaded, saved and kept', async ({ page }) => {
    await page.goto(`${ADMIN_URL}/settings/notifications`);
    const inbox = page.getByTestId('field-defaultInbox');
    await expect(inbox).toHaveValue(/@/);
    const before = await inbox.inputValue();
    await inbox.fill('inquiries-test@aacpa.sa');
    await saveSection(page, 'notification-settings');
    await page.reload();
    await expect(inbox).toHaveValue('inquiries-test@aacpa.sa');
    await inbox.fill(before);
    await saveSection(page, 'notification-settings');
  });

  test('TC-SPAM-01: the shortest fill time is loaded, saved and kept', async ({ page }) => {
    await page.goto(`${ADMIN_URL}/settings/spam`);
    const seconds = page.getByTestId('field-minFillSeconds');
    await expect(seconds).toHaveValue('3');
    await seconds.fill('4');
    await saveSection(page, 'spam-settings');
    await page.reload();
    await expect(seconds).toHaveValue('4');
    await seconds.fill('3');
    await saveSection(page, 'spam-settings');
  });
});
