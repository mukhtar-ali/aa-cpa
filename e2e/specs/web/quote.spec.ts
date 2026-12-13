import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

// The "get a quote" popup. Needs the API (seeded, so the header button is a quote link and services exist) and the web app.
const dialog = (page: Page) => page.getByRole('dialog', { name: /quote|عرض سعر/i });
const headerButton = (page: Page) => page.locator('header').getByRole('link', { name: /quote|عرض سعر/i });
const API = process.env.API_BASE_URL ?? 'http://localhost:3001';

test.describe('quote popup', () => {
    test('the header button opens it, an empty request is refused, and focus returns to the button', async ({ page }) => {
        await page.goto('/en');
        await headerButton(page).click();
        await expect(dialog(page)).toBeVisible();
        await expect(page).toHaveURL(/\/en$/);
        await dialog(page).getByRole('button', { name: /send request/i }).click();
        await expect(dialog(page).locator('a[href="#quote-service"]')).toBeVisible();
        await expect(dialog(page).locator('a[href="#quote-consent"]')).toBeVisible();
        await page.keyboard.press('Escape');
        await expect(dialog(page)).toHaveCount(0);
        await expect(headerButton(page)).toBeFocused();
    });

    test('a complete request is confirmed', async ({ page }) => {
        await page.goto('/en');
        await headerButton(page).click();
        await page.waitForTimeout(3500); // the API's guard rejects forms submitted in under 3 seconds
        const form = dialog(page);
        await form.getByLabel(/full name/i).fill('Omar Al-Salem');
        await form.getByLabel(/mobile/i).fill('0555346560');
        await form.getByLabel(/^email/i).fill('omar@example.com');
        await form.getByLabel(/service you need/i).selectOption({ index: 1 });
        await form.getByRole('checkbox').check();
        await form.getByRole('button', { name: /send request/i }).click();
        await expect(form.getByRole('status')).toBeVisible();
    });

    test('a service page preselects its service', async ({ page, request }) => {
        const services = (await (await request.get(`${API}/api/services?lang=en`)).json()) as { slug: string; title: string }[];
        test.skip(services.length === 0, 'no seeded services');
        await page.goto(`/en/services/${services[0].slug}`);
        await page.locator('main a[href*="quote=1"], section a[href*="quote=1"]:not(header a)').first().click();
        await expect(dialog(page).getByLabel(/service you need/i).locator('option:checked')).toHaveText(services[0].title);
    });

    test('a quote address opens it, and closing removes the request from the address', async ({ page }) => {
        await page.goto('/ar/contact?quote=1');
        await expect(dialog(page)).toBeVisible();
        await page.keyboard.press('Escape');
        await expect(page).toHaveURL(/\/ar\/contact$/);
        await page.reload();
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
        await expect(dialog(page)).toHaveCount(0);
    });

    test('the button in the phone menu opens it and the menu closes', async ({ page }) => {
        await page.setViewportSize({ width: 390, height: 800 });
        await page.goto('/en');
        await page.locator('header button[aria-haspopup="dialog"]').click();
        await page.getByRole('dialog').getByRole('link', { name: /quote/i }).click();
        await expect(dialog(page)).toBeVisible();
        await expect(page.getByRole('dialog')).toHaveCount(1);
        await expect(dialog(page).locator(':focus')).toHaveCount(1);
    });

    for (const lang of ['ar', 'en'] as const) {
        test(`the open popup has no axe violations (${lang})`, async ({ page }) => {
            await page.goto(`/${lang}/contact?quote=1`);
            await expect(dialog(page)).toBeVisible();
            const results = await new AxeBuilder({ page }).include('[role="dialog"]').withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
            expect(results.violations.map((v) => `${v.id}: ${v.nodes[0]?.target.join(' ')}`)).toEqual([]);
        });
    }
});
