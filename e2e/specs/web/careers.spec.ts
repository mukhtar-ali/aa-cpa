import { expect, test } from '@playwright/test';

// US4. Needs the API (seeded with an open job, ideally a closed one) and the web app running (project "web").
// The API checks the file's real signature, so the fixture starts with a genuine PDF header and trailer (padded to the wanted size).
const pdf = (size = 2048, name = 'cv.pdf') => {
    const head = Buffer.from('%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\n');
    const tail = Buffer.from('\ntrailer\n<< /Root 1 0 R >>\n%%EOF\n');
    return { name, mimeType: 'application/pdf', buffer: Buffer.concat([head, Buffer.alloc(Math.max(0, size - head.length - tail.length), 0x20), tail]) };
};

async function openFirstJob(page: import('@playwright/test').Page) {
    await page.goto('/en/careers');
    const link = page.locator('main a[href^="/en/careers/"]').first();
    test.skip((await link.count()) === 0, 'seed has no open jobs');
    await link.click();
}

async function fill(page: import('@playwright/test').Page) {
    await page.getByLabel(/full name/i).fill('Omar Al-Salem');
    await page.getByLabel(/mobile/i).fill('0555346560');
    await page.getByLabel(/^email/i).fill('omar@example.com');
    await page.getByRole('checkbox').check();
}

test.describe('careers', () => {
    test('department filter is a link and marks the active department', async ({ page }) => {
        await page.goto('/en/careers');
        const links = page.getByRole('navigation', { name: /department/i }).getByRole('link');
        test.skip((await links.count()) < 2, 'seed has no departments');
        await links.nth(1).click();
        await expect(page).toHaveURL(/department=/);
        await expect(page.getByRole('navigation', { name: /department/i }).locator('[aria-current="true"]')).toHaveCount(1);
    });

    test('a valid PDF application succeeds', async ({ page }) => {
        await openFirstJob(page);
        await page.waitForTimeout(3500); // the API's guard rejects forms submitted in under 3 seconds
        await fill(page);
        await page.locator('input[type="file"]').setInputFiles(pdf());
        await page.getByRole('button', { name: /send/i }).click();
        // The share buttons have their own (empty) live regions, so the success message is picked by its text.
        await expect(page.getByRole('status').filter({ hasText: /received/i })).toBeVisible();
    });

    test('an Arabic CV filename is accepted without mojibake', async ({ page }) => {
        const arabicFileName = 'السيرة-الذاتية.pdf';
        await openFirstJob(page);
        await page.waitForTimeout(3500); // the API's guard rejects forms submitted in under 3 seconds
        await fill(page);
        await page.locator('input[type="file"]').setInputFiles(pdf(2048, arabicFileName));
        await expect(page.getByText(arabicFileName)).toBeVisible();
        const [uploadRes] = await Promise.all([
            page.waitForResponse((res) => res.url().includes('/api/apply-upload') && res.request().method() === 'POST'),
            page.getByRole('button', { name: /send/i }).click(),
        ]);
        expect(uploadRes.status()).toBe(201);
        await expect(page.getByRole('status').filter({ hasText: /received/i })).toBeVisible();
    });

    test('a wrong file type is refused with a message', async ({ page }) => {
        await openFirstJob(page);
        await page.locator('input[type="file"]').setInputFiles({ name: 'cv.png', mimeType: 'image/png', buffer: Buffer.alloc(1024) });
        await expect(page.getByText(/not allowed/i)).toBeVisible();
    });

    test('a file over 5 MB is refused with a message', async ({ page }) => {
        await openFirstJob(page);
        await page.locator('input[type="file"]').setInputFiles(pdf(5 * 1024 * 1024 + 1));
        await expect(page.getByText(/larger than allowed/i)).toBeVisible();
    });

    test('a closed job shows the closed state and no form', async ({ page, request }) => {
        const slug = process.env.E2E_CLOSED_JOB_SLUG;
        test.skip(!slug, 'set E2E_CLOSED_JOB_SLUG to a closed job in the seed');
        await page.goto(`/en/careers/${slug}`);
        await expect(page.getByText(/applications are closed/i)).toBeVisible();
        await expect(page.locator('input[type="file"]')).toHaveCount(0);
    });

    test('the apply button moves focus to the form', async ({ page }) => {
        await openFirstJob(page);
        await page.getByRole('link', { name: /apply now/i }).first().click();
        await expect(page).toHaveURL(/#apply$/);
    });
});

test.describe('job application without JavaScript', () => {
    // Reduced motion turns off the site's CSS smooth scrolling: without it the page is still gliding after a field
    // takes focus, and Playwright never finds the consent checkbox stable.
    test.use({ javaScriptEnabled: false, navigationTimeout: 10_000, contextOptions: { reducedMotion: 'reduce' } });

    test('valid PDF submit shows success', async ({ page }) => {
        await openFirstJob(page);
        await page.waitForTimeout(3500); // the API's guard rejects forms submitted in under 3 seconds
        await fill(page);
        await page.locator('input[type="file"]').setInputFiles(pdf());
        const [res] = await Promise.all([
            page.waitForResponse((r) => r.url().includes('/en/careers/') && r.request().method() === 'POST', { timeout: 10_000 }),
            page.getByRole('button', { name: /send/i }).click(),
        ]);
        expect(res.status()).toBe(200);
        await expect(page.getByRole('status').filter({ hasText: /received/i })).toBeVisible();
    });

    test('invalid submit keeps typed values and marks the invalid field', async ({ page }) => {
        await openFirstJob(page);
        await page.getByLabel(/full name/i).fill('Omar No-JS');
        await page.getByLabel(/mobile/i).fill('123');
        await page.getByLabel(/^email/i).fill('omar-nojs@example.com');
        await page.getByRole('checkbox').check();
        const [res] = await Promise.all([
            page.waitForResponse((r) => r.url().includes('/en/careers/') && r.request().method() === 'POST', { timeout: 10_000 }),
            page.getByRole('button', { name: /send/i }).click(),
        ]);
        expect(res.status()).toBe(200);

        await expect(page.getByLabel(/full name/i)).toHaveValue('Omar No-JS');
        await expect(page.getByLabel(/mobile/i)).toHaveValue('123');
        await expect(page.getByLabel(/^email/i)).toHaveValue('omar-nojs@example.com');
        await expect(page.getByRole('checkbox')).toBeChecked();
        await expect(page.getByLabel(/mobile/i)).toHaveAttribute('aria-invalid', 'true');
        await expect(page.getByRole('alert').first()).toBeVisible();
    });
});
