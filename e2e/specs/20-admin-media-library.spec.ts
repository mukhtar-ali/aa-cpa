import { test, expect, type Page } from '@playwright/test';
import { ADMIN_URL, fillBilingual, loginAsAdmin } from '../fixtures/test-helpers';

/**
 * Feature 005 quickstart Q7 (Story 8): upload a picture once, reuse it from the library, describe it in one place, and
 * delete it only when nothing uses it. The backfill, rich text and audit cases are covered by admin-media.e2e-spec.ts.
 */

/** A 2×2 red PNG. */
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAACXBIWXMAAAPoAAAD6AG1e1JrAAAAEklEQVQImWM4ISd3Qk6OAUIBAB8mBBGFRCvEAAAAAElFTkSuQmCC',
  'base64',
);

async function addAuthor(page: Page, name: string, photo: () => Promise<void>) {
  await page.goto(`${ADMIN_URL}/authors`);
  await page.getByTestId('add-admin-authors').click();
  await fillBilingual(page, 'name', name, name);
  await fillBilingual(page, 'role', 'كاتب', 'Writer');
  await fillBilingual(page, 'bio', 'نبذة', 'Biography');
  await photo();
  await page.getByTestId('save-admin-authors').click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
}

async function removeAuthor(page: Page, name: string) {
  await page.goto(`${ADMIN_URL}/authors`);
  await page.getByRole('button', { name: `Delete ${name}` }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Delete' }).click();
  await expect(page.getByRole('button', { name: `Delete ${name}` })).toHaveCount(0);
}

async function openAsset(page: Page, fileName: string) {
  await page.goto(`${ADMIN_URL}/media`);
  await page.getByRole('textbox', { name: 'Search by file name or description' }).fill(fileName);
  await page.getByRole('button', { name: new RegExp(`Details of .*${fileName}`) }).click();
  return page.getByRole('dialog');
}

test.describe('Module 20: Media library (feature 005, Q7)', () => {
  test('reuse, describe once, and delete only when unused', async ({ page, request }) => {
    await loginAsAdmin(page);
    const file = `q7-${Date.now()}`;
    const first = `First ${file}`;
    const second = `Second ${file}`;
    const photo = page.getByTestId('image-avatar');

    await addAuthor(page, first, async () => {
      await photo.locator('input[type="file"]').setInputFiles({ name: `${file}.png`, mimeType: 'image/png', buffer: PNG });
      await expect(page.getByTestId('avatar-url')).not.toHaveValue('');
      await fillBilingual(page, 'avatar-alt', 'صورة الكاتب', 'Author portrait');
    });

    // Reused from the library: the address and both descriptions come with it.
    await addAuthor(page, second, async () => {
      await page.getByTestId('avatar-library').click();
      const picker = page.getByRole('dialog', { name: 'Choose an image' });
      await picker.getByRole('textbox', { name: 'Search by file name or description' }).fill(file);
      await picker.getByRole('button', { name: new RegExp(`Choose .*${file}`) }).click();
      await expect(page.getByTestId('avatar-alt-input-ar')).toHaveValue('صورة الكاتب');
    });

    let detail = await openAsset(page, file);
    await expect(detail).toContainText(first);
    await expect(detail).toContainText(second);
    await expect(detail.getByRole('button', { name: 'Delete image' })).toHaveCount(0);
    await detail.getByLabel('Description in English (alt text)').fill('A better description');
    await detail.getByRole('button', { name: 'Save description' }).click();
    await expect(page.getByText('Places updated: 2.')).toBeVisible();

    // The second author's form now shows the new text.
    await page.goto(`${ADMIN_URL}/authors`);
    await page.getByRole('button', { name: `Edit ${second}` }).click();
    await page.getByTestId('avatar-alt-tab-en').click();
    await expect(page.getByTestId('avatar-alt-input-en')).toHaveValue('A better description');

    await removeAuthor(page, first);
    await removeAuthor(page, second);

    detail = await openAsset(page, file);
    const address = await detail.locator('img').getAttribute('src');
    expect((await request.get(address!)).status()).toBe(200);
    await detail.getByRole('button', { name: 'Delete image' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Delete image' }).click();
    await expect(page.getByText('Image deleted')).toBeVisible();
    await expect(page.getByText('No images found.')).toBeVisible();
    expect((await request.get(address!)).status()).toBe(404);
  });
});
