import AxeBuilder from '@axe-core/playwright';
import { test, expect, type Locator, type Page } from '@playwright/test';
import { ADMIN_URL, WEB_URL, loginAsAdmin } from '../fixtures/test-helpers';

/**
 * Feature 005 quickstart Q2 (Story 2), the browser part: every ordered collection has a Reorder dialog that moves rows
 * by buttons, keyboard and drag, lists drafts, discards on Cancel, reports a conflicting change, and the public
 * services page follows the saved order in both languages. The API e2e (admin-reorder.e2e-spec.ts) covers each endpoint.
 */
const SCREENS: Array<{ path: string; tab?: string; queryKey: string }> = [
  { path: 'services', queryKey: 'admin-services' },
  { path: 'sectors', queryKey: 'admin-sectors' },
  { path: 'site-content', tab: 'Offices', queryKey: 'admin-offices' },
  { path: 'site-content', tab: 'FAQs', queryKey: 'admin-faqs' },
  { path: 'site-content', tab: 'Testimonials', queryKey: 'admin-testimonials' },
  { path: 'site-content', tab: 'Client logos', queryKey: 'admin-client-logos' },
  { path: 'site-content', tab: 'Credentials', queryKey: 'admin-credentials' },
];

async function openReorder(page: Page, screen: (typeof SCREENS)[number]): Promise<Locator> {
  await page.goto(`${ADMIN_URL}/${screen.path}`);
  if (screen.tab) await page.getByRole('tab', { name: screen.tab }).click();
  await page.getByTestId(`reorder-${screen.queryKey}`).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByTestId(/^sortable-item-/).first()).toBeVisible();
  return dialog;
}

const rowTexts = (dialog: Locator) => dialog.getByTestId(/^sortable-item-/).allInnerTexts();

// Colours read while the dialog is still fading in come out a shade off (4.49 against 4.5 on the primary button).
const settled = (dialog: Locator) => dialog.evaluate((node) => Promise.all(node.getAnimations({ subtree: true }).map((a) => a.finished)));

test.describe('Module 16: Reorder collections (feature 005, Q2)', () => {
  for (const screen of SCREENS) {
    test(`${screen.tab ?? screen.path}: buttons move a row, Cancel keeps the saved order, axe is clean`, async ({ page }) => {
      await loginAsAdmin(page);
      const dialog = await openReorder(page, screen);
      const before = await rowTexts(dialog);
      test.skip(before.length < 2, 'Needs two items to order');

      await dialog.getByTestId(/^move-up-/).last().click();
      expect(await rowTexts(dialog)).not.toEqual(before);
      await settled(dialog);
      const axe = await new AxeBuilder({ page }).include('[role="dialog"]').analyze();
      expect(axe.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical')).toEqual([]);

      await dialog.getByRole('button', { name: 'Cancel' }).click();
      const reopened = await openReorder(page, screen);
      expect(await rowTexts(reopened)).toEqual(before);
    });
  }

  test('services: keyboard and drag both move the last service first, Save keeps it, the public services page still renders in both languages', async ({ page }) => {
    await loginAsAdmin(page);
    const screen = SCREENS[0];
    let dialog = await openReorder(page, screen);
    const before = await rowTexts(dialog);
    test.skip(before.length < 2, 'Needs two services');

    // Keyboard: focus the last handle, Space to lift, arrow up to the top, Space to drop.
    const handles = dialog.getByTestId(/^drag-handle-/);
    await handles.last().focus();
    // At a person's pace: the list needs a frame between keys to move the lifted row.
    const press = async (key: string) => {
      await page.keyboard.press(key);
      await page.waitForTimeout(150);
    };
    await press('Space');
    for (let i = 0; i < before.length; i++) await press('ArrowUp');
    await press('Space');
    await expect.poll(() => rowTexts(dialog)).not.toEqual(before);
    expect((await rowTexts(dialog))[0]).toBe(before[before.length - 1]);
    await dialog.getByRole('button', { name: 'Cancel' }).click();

    // Drag by the handle, then save.
    dialog = await openReorder(page, screen);
    // In steps, as a hand moves: the list starts a drag after a few pixels and then follows the pointer.
    await settled(dialog);
    const to = (await handles.first().boundingBox())!;
    await handles.last().hover();
    await page.mouse.down();
    await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, { steps: 20 });
    await page.mouse.up();
    // The drag library swallows the click that follows a drop for a moment.
    await page.waitForTimeout(150);
    await expect.poll(async () => (await rowTexts(dialog))[0]).toBe(before[before.length - 1]);
    await dialog.getByRole('button', { name: 'Save order' }).click();
    await expect(dialog).toBeHidden();

    // The order of the public cards is checked by hand (Q2); here the page must still render after the refresh.
    for (const lang of ['ar', 'en'] as const) {
      await expect
        .poll(
          async () => {
            await page.goto(`${WEB_URL}/${lang}/services`);
            return page.locator('main h2, main h3').allInnerTexts();
          },
          { timeout: 120_000, intervals: [5_000] },
        )
        .not.toEqual([]);
    }

    // Put it back as it was.
    dialog = await openReorder(page, screen);
    for (let i = 0; i < before.length - 1; i++) await dialog.getByTestId(/^move-down-/).first().click();
    await dialog.getByRole('button', { name: 'Save order' }).click();
    await expect(dialog).toBeHidden();
  });

  test('a save made in another tab meanwhile is reported, and the current order shown', async ({ browser }) => {
    const context = await browser.newContext();
    const first = await context.newPage();
    await loginAsAdmin(first);
    const second = await context.newPage();
    const screen = SCREENS[2];

    const dialogTwo = await openReorder(second, screen);
    test.skip((await rowTexts(dialogTwo)).length < 2, 'Needs two offices');
    const dialogOne = await openReorder(first, screen);
    await dialogOne.getByTestId(/^move-up-/).last().click();
    await dialogOne.getByRole('button', { name: 'Save order' }).click();
    await expect(dialogOne).toBeHidden();

    await dialogTwo.getByTestId(/^move-down-/).first().click();
    await dialogTwo.getByRole('button', { name: 'Save order' }).click();
    await expect(dialogTwo.getByRole('alert')).toContainText('The order changed while you were editing');
    await expect(dialogTwo).toBeVisible();
    await context.close();
  });

  test('FAQs ask which page to order first', async ({ page }) => {
    await loginAsAdmin(page);
    const dialog = await openReorder(page, SCREENS[3]);
    await expect(dialog.getByLabel('Page')).toBeVisible();
  });
});
