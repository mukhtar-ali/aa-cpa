import { expect, test, type Page } from '@playwright/test';

// US3. Needs the API seeded with an APPROVED estimator config and a testimonial for the home placement, and the web app running.
// The not-approved case needs the API started with the estimator in draft; set E2E_ESTIMATOR_DRAFT=1 for that run.

/** Answers whatever the stored questions ask (choices or a typed amount) until the range is shown. */
async function answerAll(page: Page) {
    const next = page.getByRole('button', { name: /^(start estimate|next|your estimated range)$/i });
    for (let step = 0; step < 10 && (await next.count()) > 0; step += 1) {
        const amount = page.locator('input[inputmode="numeric"]');
        if ((await amount.count()) > 0) await amount.fill('12000000');
        else await page.locator('fieldset input[type="radio"]').first().check();
        const progress = await page.getByRole('progressbar').first().getAttribute('aria-label');
        await next.click();
        await expect(async () => {
            const moved = (await next.count()) === 0 || (await page.getByRole('progressbar').first().getAttribute('aria-label')) !== progress;
            expect(moved).toBe(true);
        }).toPass();
    }
}

test.describe('estimator', () => {
    test.skip(!!process.env.E2E_ESTIMATOR_DRAFT, 'run against the draft config');

    test('answers the questions, shows a range with the disclaimer, then offers a formal quote', async ({ page }) => {
        await page.goto('/en');
        await answerAll(page);
        await expect(page.getByText(/SAR\s?[\d,]+\s?[–-]\s?SAR\s?[\d,]+|ريال/).first()).toBeVisible();
        await expect(page.getByText(/illustrative|not constitute/i).first()).toBeVisible();
        await expect(page.getByRole('button', { name: /request a formal quote/i })).toBeVisible();
    });

    test('quote request shows a confirmation', async ({ page }) => {
        await page.goto('/en');
        await answerAll(page);
        await page.getByRole('button', { name: /request a formal quote/i }).click();
        const form = page.locator('form', { has: page.getByRole('button', { name: /send request/i }) });
        await page.waitForTimeout(3500); // the API's guard rejects forms submitted in under 3 seconds
        await form.getByLabel(/full name/i).fill('Omar Al-Salem');
        await form.getByLabel(/mobile/i).fill('0555346560');
        await form.getByLabel(/^email/i).fill('omar@example.com');
        await form.getByRole('checkbox').check();
        await form.getByRole('button', { name: /send request/i }).click();
        await expect(page.getByRole('status').filter({ hasText: /contact you/i })).toBeVisible();
    });
});

test('not-approved estimator shows the contact call to action instead', async ({ page }) => {
    test.skip(!process.env.E2E_ESTIMATOR_DRAFT, 'needs the API with the estimator in draft');
    await page.goto('/en');
    await expect(page.getByRole('link', { name: /contact us/i }).last()).toBeVisible();
    await expect(page.getByText(/question 1 of/i)).toHaveCount(0);
});
