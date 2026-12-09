import { expect, test } from '@playwright/test';

// US2. Needs the API (seeded) and the web app running (project "web").
const url = (lang: 'ar' | 'en') => `/${lang}/contact`;

test.describe('contact form', () => {
    test('valid submission shows the success message', async ({ page }) => {
        await page.goto(url('en'));
        await page.waitForTimeout(3500); // the API's guard rejects forms submitted in under 3 seconds
        await page.getByLabel(/full name/i).fill('Omar Al-Salem');
        await page.getByLabel(/mobile/i).fill('0555346560');
        await page.getByLabel(/^email/i).fill('omar@example.com');
        await page.getByLabel(/your message/i).fill('We need an external audit for next year.');
        await page.getByRole('checkbox').check();
        await page.getByRole('button', { name: /send/i }).click();
        await expect(page.getByRole('status')).toBeVisible();
    });

    test('invalid input shows an error summary that takes focus', async ({ page }) => {
        await page.goto(url('en'));
        await page.getByRole('button', { name: /send/i }).click();
        const summary = page.getByRole('alert').first();
        await expect(summary).toBeVisible();
        await expect(summary).toBeFocused();
    });

    test('double click sends one request', async ({ page }) => {
        let calls = 0;
        await page.route('**/en/contact', (route) => {
            if (route.request().method() === 'POST') calls += 1;
            return route.continue();
        });
        await page.goto(url('en'));
        await page.waitForTimeout(3500);
        await page.getByLabel(/full name/i).fill('Omar');
        await page.getByLabel(/mobile/i).fill('0555346560');
        await page.getByLabel(/^email/i).fill('omar@example.com');
        await page.getByLabel(/your message/i).fill('A long enough message here.');
        await page.getByRole('checkbox').check();
        await page.getByRole('button', { name: /send/i }).dblclick();
        await expect(page.getByRole('status')).toBeVisible();
        expect(calls).toBe(1);
    });

    test('consent links to the privacy policy in the same language', async ({ page }) => {
        await page.goto(url('ar'));
        await expect(page.locator('a[href="/ar/privacy"]').first()).toBeVisible();
    });

    test('keyboard only: tab order reaches the submit button', async ({ page }) => {
        await page.goto(url('en'));
        await page.getByLabel(/full name/i).focus();
        // Mobile, email, service, message, consent checkbox, privacy link, then Send: every stop in a sensible order, no trap.
        const send = page.getByRole('button', { name: /send/i });
        let reached = false;
        for (let i = 0; i < 10 && !reached; i += 1) {
            await page.keyboard.press('Tab');
            reached = await send.evaluate((el) => el === document.activeElement);
        }
        await expect(send).toBeFocused();
    });

    test('?service= preselects the service', async ({ page, request }) => {
        const services = (await (await request.get(`${process.env.API_BASE_URL ?? 'http://localhost:3001'}/api/services?lang=en`)).json()) as { slug: string; title: string }[];
        test.skip(services.length === 0, 'no seeded services');
        await page.goto(`${url('en')}?service=${services[0].slug}`);
        await expect(page.getByRole('combobox', { name: /^service/i })).toHaveValue(/.+/);
    });
});

test.describe('contact form without JavaScript', () => {
    // Reduced motion turns off the site's CSS smooth scrolling: without it the page is still gliding after a field
    // takes focus, and Playwright never finds the consent checkbox stable.
    test.use({ javaScriptEnabled: false, navigationTimeout: 10_000, contextOptions: { reducedMotion: 'reduce' } });

    test('valid submit shows success and creates a lead', async ({ page }) => {
        await page.goto(url('en'));
        await page.waitForTimeout(3500); // the API's guard rejects forms submitted in under 3 seconds
        await page.getByLabel(/full name/i).fill('Omar No-JS');
        await page.getByLabel(/mobile/i).fill('055 534 6560');
        await page.getByLabel(/^email/i).fill('omar-nojs@example.com');
        await page.getByLabel(/your message/i).fill('We need an external audit for next year without JavaScript.');
        await page.getByRole('checkbox').check();
        const [res] = await Promise.all([
            page.waitForResponse((r) => r.url().includes('/en/contact') && r.request().method() === 'POST', { timeout: 10_000 }),
            page.getByRole('button', { name: /send/i }).click(),
        ]);
        expect(res.status()).toBe(200);
        await expect(page.getByRole('status')).toBeVisible();
    });

    test('invalid submit keeps the typed values and marks the invalid field', async ({ page }) => {
        await page.goto(url('en'));
        await page.getByLabel(/full name/i).fill('Omar Al-Salem');
        await page.getByLabel(/mobile/i).fill('123');
        await page.getByLabel(/^email/i).fill('omar@example.com');
        await page.getByLabel(/your message/i).fill('We need an external audit for next year.');
        await page.getByRole('checkbox').check();
        const [res] = await Promise.all([
            page.waitForResponse((r) => r.url().includes('/en/contact') && r.request().method() === 'POST', { timeout: 10_000 }),
            page.getByRole('button', { name: /send/i }).click(),
        ]);
        expect(res.status()).toBe(200);

        await expect(page.getByLabel(/full name/i)).toHaveValue('Omar Al-Salem');
        await expect(page.getByLabel(/mobile/i)).toHaveValue('123');
        await expect(page.getByLabel(/^email/i)).toHaveValue('omar@example.com');
        await expect(page.getByLabel(/your message/i)).toHaveValue('We need an external audit for next year.');
        await expect(page.getByRole('checkbox')).toBeChecked();
        await expect(page.getByLabel(/mobile/i)).toHaveAttribute('aria-invalid', 'true');
        await expect(page.getByRole('alert').first()).toBeVisible();
    });
});
