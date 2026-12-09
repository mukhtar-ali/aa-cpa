import { expect, test } from '@playwright/test';

// Regression check: failing content images must not widen mobile layouts (360 px viewport).
const PAGES = ['/ar', '/en', '/ar/about', '/ar/services', '/ar/sectors', '/ar/articles'] as const;

test.describe('broken images on mobile (360px)', () => {
    test.use({ viewport: { width: 360, height: 800 } });

    for (const path of PAGES) {
        test(`${path} has no horizontal overflow when content images fail to load`, async ({ page }) => {
            await page.route('**/uploads/**', (route) => route.abort());
            await page.route(/\.(?:webp|jpe?g|png)(?:[?#].*)?$/i, (route) => route.abort());

            const response = await page.goto(path);
            expect(response?.status()).toBe(200);
            await page.waitForLoadState('networkidle');

            // Most images are loading="lazy" and sit below the fold (or off to the side in the logo marquee), so the browser
            // never requests them and they never break; without this the test passes even when a broken image would widen
            // the layout. Make every image eager so each one is requested and fails.
            await page.evaluate(() => {
                for (const img of document.images) img.loading = 'eager';
            });
            await page.waitForLoadState('networkidle');
            await page.waitForFunction(() => [...document.images].every((img) => img.complete));
            const unrequested = await page.evaluate(() => [...document.images].filter((img) => !img.complete).length);
            expect(unrequested, `${path} still has images that never loaded or failed`).toBe(0);

            const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
            expect(scrollWidth, `${path} scrollWidth exceeded 360px`).toBeLessThanOrEqual(360);
        });
    }
});
