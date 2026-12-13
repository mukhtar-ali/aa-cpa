import { test, expect } from '@playwright/test';
import { loginAsAdmin } from '../fixtures/test-helpers';

test.describe('Module 10: System Settings Deep Testing (Bilingual English & Arabic Production Data)', () => {
  test.beforeEach(async ({ page }) => {
    await loginAsAdmin(page);
  });

  test('TC-SET-01: General Info and Social Media screens are gone (ADM-17); their old addresses open SEO Defaults', async ({ page }) => {
    // Nothing on the website read those settings; contact details and social links live in Site Content > Header & footer.
    for (const path of ['/settings', '/settings/social']) {
      await page.goto(`http://localhost:3002${path}`);
      await page.waitForURL('**/settings/seo');
    }
    const settingsNav = page.locator('nav').filter({ hasText: 'SEO Defaults' }).first();
    await expect(settingsNav.getByText('General Info', { exact: true })).toHaveCount(0);
    await expect(settingsNav.getByText('Social Media', { exact: true })).toHaveCount(0);
    await expect(page.getByRole('link', { name: 'General Info' })).toHaveCount(0);
    await expect(page.getByRole('link', { name: 'Social Media' })).toHaveCount(0);
  });

  test('TC-SET-02: Contact details and social links are edited in Site Content > Header & footer and reach the website', async ({ page, request }) => {
    await page.goto('http://localhost:3002/site-content');
    await page.getByRole('tab', { name: 'Header & footer' }).click();
    const form = page.getByTestId('section-form-site-chrome');
    const phone = form.getByTestId('field-utility-phone-value');
    const social = form.getByTestId('field-footer-socials-0-href');
    await expect(phone).toBeVisible();
    const original = { phone: await phone.inputValue(), social: await social.inputValue() };

    const save = async () => {
      const saved = page.waitForResponse((res) => res.url().includes('/api/admin/sections/site-chrome') && res.request().method() === 'PUT');
      await form.getByTestId('section-save-site-chrome').click();
      expect((await saved).status()).toBe(200);
    };

    try {
      await phone.fill('+966 11 000 0000');
      await social.fill('https://www.linkedin.com/company/set-02-check');
      await save();
      // The website reads the header and footer from this endpoint.
      const chrome = await (await request.get('http://localhost:3001/api/site/chrome?lang=en')).json();
      expect(chrome.utility.phone.value).toBe('+966 11 000 0000');
      expect(chrome.footer.socials[0].href).toBe('https://www.linkedin.com/company/set-02-check');
    } finally {
      await phone.fill(original.phone);
      await social.fill(original.social);
      await save();
    }
  });

  test('TC-SET-03: Home page SEO tab - update bilingual metadata (EN & AR)', async ({ page, request }) => {
    await page.goto('http://localhost:3002/home');
    await page.waitForLoadState('domcontentloaded');
    await page.getByRole('tab', { name: 'SEO', exact: true }).click();

    const enTitle = 'Apex Horizon | Luxury Waterfront Residences & Sky Towers';
    const enDesc = 'Explore premier luxury towers, penthouses, and bespoke waterfront residences developed by Apex Horizon.';
    const enKeywords = 'luxury real estate, sky towers, penthouses, Dubai developments';

    const arTitle = 'أبكس هورايزون | عقارات وأبراج سكنية فاخرة بإطلالات ساحرة';
    const arDesc = 'اكتشف نخبة المشاريع السكنية والأبراج الذكية الفاخرة وشقق البنتهاوس مع أبكس هورايزون.';
    const arKeywords = 'عقارات فاخرة, شقق دبي, أبراج سكنية, بنتهاوس';

    // English Tab
    await page.getByRole('tab', { name: 'EN', exact: true }).click();
    await page.locator('input[name="title.en"]').fill(enTitle);
    await page.locator('[name="description.en"]').fill(enDesc);
    await page.locator('input[name="keywords.en"]').fill(enKeywords);

    // Arabic Tab
    await page.getByRole('tab', { name: 'AR', exact: true }).click();
    await page.locator('input[name="title.ar"]').fill(arTitle);
    await page.locator('[name="description.ar"]').fill(arDesc);
    await page.locator('input[name="keywords.ar"]').fill(arKeywords);

    const saveButton = page.getByRole('button', { name: /save seo for/i });
    await saveButton.click();
    await expect(saveButton).toBeEnabled({ timeout: 5000 });

    // Reload UI to confirm persistence
    await page.reload();
    await page.waitForLoadState('domcontentloaded');
    await page.getByRole('tab', { name: 'SEO', exact: true }).click();
    await page.getByRole('tab', { name: 'EN', exact: true }).click();
    await expect(page.locator('input[name="title.en"]')).toHaveValue(enTitle);
    await page.getByRole('tab', { name: 'AR', exact: true }).click();
    await expect(page.locator('input[name="title.ar"]')).toHaveValue(arTitle);
  });

  test('TC-SET-04: SEO defaults and tracking - bilingual defaults, GA4, and GTM IDs', async ({ page, request }) => {
    await page.goto('http://localhost:3002/settings/seo');
    await page.waitForLoadState('domcontentloaded');

    const enTemplate = '%s | Apex Horizon Official';
    const enDesc = 'Global headquarters and prime luxury real estate developments.';
    const enKeywords = 'real estate, investment, prime residences';

    const arTemplate = '%s | أبكس هورايزون الرسمية';
    const arDesc = 'البوابة الرسمية لأرقى المشاريع العقارية والاستثمارات المعمارية.';
    const arKeywords = 'استثمار عقاري, أبراج فاخرة, دبي';

    const gaId = 'G-APEX776655';
    const gtmId = 'GTM-APEX889';

    await page.getByRole('tab', { name: /site defaults/i }).click();

    // English Tab
    await page.getByRole('tab', { name: 'EN', exact: true }).click();
    await page.locator('[name="metaTitleTemplate.en"]:visible').fill(enTemplate);
    await page.locator('[name="metaDescription.en"]:visible').fill(enDesc);
    await page.locator('[name="keywords.en"]:visible').fill(enKeywords);

    // Arabic Tab
    await page.getByRole('tab', { name: 'AR', exact: true }).click();
    await page.locator('[name="metaTitleTemplate.ar"]:visible').fill(arTemplate);
    await page.locator('[name="metaDescription.ar"]:visible').fill(arDesc);
    await page.locator('[name="keywords.ar"]:visible').fill(arKeywords);

    // The button stays enabled until the request starts, so wait for the answer itself before moving on.
    const save = async (button: ReturnType<typeof page.getByRole>) => {
      const saved = page.waitForResponse((res) => res.url().includes('/seo-global') && res.request().method() === 'PUT');
      await button.click();
      expect((await saved).status()).toBe(200);
    };

    let saveButton = page.getByRole('button', { name: /save changes/i });
    await save(saveButton);

    // Tracking IDs live on their own page; saving it must keep the defaults saved above.
    await page.goto('http://localhost:3002/settings/seo-tracking');
    await page.waitForLoadState('domcontentloaded');
    await page.locator('input[name="googleAnalyticsId"]').fill(gaId);
    await page.locator('input[name="googleTagManagerId"]').fill(gtmId);
    saveButton = page.getByRole('button', { name: /save changes/i });
    await save(saveButton);

    // Verify in API
    // The API answers in the language asked for (Arabic when none is).
    const apiRes = await request.get('http://localhost:3001/api/common/seo-global/web', { headers: { 'Accept-Language': 'en' } });
    const apiData = await apiRes.json();
    expect(apiData.googleAnalyticsId).toBe(gaId);
    expect(apiData.googleTagManagerId).toBe(gtmId);
    expect(apiData.metaDescription).toBe(enDesc);
  });

  test('TC-SET-05: Email Settings - configure enterprise SMTP credentials & test harness', async ({ page }) => {
    await page.goto('http://localhost:3002/settings/email');
    await page.waitForLoadState('domcontentloaded');

    await page.locator('input[name="smtpHost"]').fill('smtp.sendgrid.net');
    await page.locator('input[name="smtpPort"]').fill('587');
    await page.locator('input[name="smtpUser"]').fill('apikey');
    await page.locator('input[name="smtpFromEmail"]').fill('no-reply@apexhorizon.com');
    await page.locator('input[name="smtpFromName"]').fill('Apex Horizon Notifications');

    const saveButton = page.getByRole('button', { name: /save changes/i });
    await saveButton.click();
    await expect(saveButton).toBeEnabled({ timeout: 5000 });

    // Test harness availability
    await expect(page.getByText(/send a test email/i)).toBeVisible();
    await expect(page.getByRole('button', { name: /send test/i })).toBeVisible();
  });
});
