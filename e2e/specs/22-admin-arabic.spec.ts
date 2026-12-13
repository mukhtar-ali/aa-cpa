import { test, expect, type Page } from '@playwright/test';
import { ADMIN_URL, API_URL, TEST_CREDENTIALS } from '../fixtures/test-helpers';

/**
 * Feature 005, Story 10 (Q9): an Arabic-speaking member of staff sees every screen in Arabic, right to left, and can
 * switch to English and back; the choice is saved with the account.
 */
const ROUTES = [
  '/', '/monitoring', '/monitoring/analytics', '/monitoring/errors', '/leads', '/contact-submissions', '/media', '/users',
  '/roles', '/audit', '/services', '/sectors', '/news', '/article-categories', '/authors', '/careers', '/job-departments',
  '/site-content', '/estimator', '/home', '/about-page', '/contact-page', '/redirects', '/user', '/user/account',
  '/user/appearance', '/settings', '/settings/system', '/settings/seo', '/settings/seo-tracking', '/settings/email',
  '/settings/notifications', '/settings/email-delivery', '/settings/spam', '/404', '/403', '/500', '/503',
];

async function setLanguage(page: Page, adminLanguage: 'ar' | 'en') {
  const login = await page.request.post(`${API_URL}/api/auth/login`, { data: { email: TEST_CREDENTIALS.email, password: TEST_CREDENTIALS.password } });
  const { token } = await login.json();
  const saved = await page.request.post(`${API_URL}/api/auth/update-language`, { data: { adminLanguage }, headers: { Authorization: `Bearer ${token}` } });
  expect(saved.ok()).toBeTruthy();
}

async function signIn(page: Page) {
  await page.goto(`${ADMIN_URL}/sign-in`);
  await page.locator('input[type="email"]').fill(TEST_CREDENTIALS.email);
  await page.locator('input[type="password"]').fill(TEST_CREDENTIALS.password);
  await page.getByRole('button', { name: 'تسجيل الدخول' }).click();
  await expect(page).not.toHaveURL(/\/sign-in/, { timeout: 10_000 });
}

/**
 * Latin words in the interface itself: visible text, placeholders and accessible names. What people typed (form values,
 * table rows, cards showing stored records) is content and is left out.
 */
function englishOnScreen(page: Page) {
  return page.evaluate(() => {
    const CONTENT = 'tbody, [data-content], [dir="ltr"], bdi, code, kbd, .ck-editor, input, textarea, [data-slot="dropdown-menu-shortcut"]';
    // "legend icon" is the chart library's own label on the legend swatches: it cannot be set from outside.
    const ALLOWED = /\blegend icon\b|\b(SEO|SMTP|TLS|SSL|CSV|PDF|API|JSON|PDPL|LCP|FID|CLS|TTFB|INP|AR|EN|JS|JavaScript|ERP|Promise|HTML|URL|ID|GA4|GTM|Google|Analytics|Tag|Manager|Meta|Facebook|Open|Graph|Cloudflare|Turnstile|WhatsApp|LinkedIn|Canonical|noindex|English|Next\.js|TURNSTILE_SECRET|window\.onerror|Escape|Abdulrahman AlShubayshiri|Almarai|Inter|Manrope|index, follow|service|revenue|entities|books|alt\+T)\b/gi;
    // Records left in the test database by the other specs, shown in names and accessible labels.
    const TEST_DATA = /q\d-mxl\w+(-team)?|Q\d mxl\w+( (person \d|Camelia|Badr|Amal))?|Please call me about an audit\.|senior-auditor|external-audit|insights|advisory|Applicant|Browser Tester|E2E admin|Candidate|Viewer|Client \d+|(?<=محرر الخدمات )[a-z0-9]+|Lead( \d+)?/g;
    const found = new Set<string>();
    // A record's title also appears inside its row's button names ("Edit <title>"); longest first.
    const records = [...document.querySelectorAll('[data-content]')].map((node) => (node.textContent ?? '').trim()).filter(Boolean).sort((a, b) => b.length - a.length);
    // Slugs are addresses, the same in every language.
    const SLUG = /\b[a-z0-9]+(?:-[a-z0-9]+)+\b/g;
    const check = (text: string | null) => {
      const value = (text ?? '').trim();
      // Example addresses, links and file paths are the same in every language.
      const words = records.reduce((rest, record) => rest.split(record).join(''), value).replace(/smtp\.example\.com|GTM-X+|G-X+|#quote|\S+@\S+|https?:\/\/\S*|\/[\w\-./]+|\{\w+\}/g, '').replace(SLUG, '').replace(TEST_DATA, '').replace(ALLOWED, '');
      if (/[A-Za-z]{3,}/.test(words)) found.add(value.slice(0, 120));
    };
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const element = node.parentElement;
      if (!element || element.closest(`${CONTENT}, script, style, svg`)) continue;
      check(node.textContent);
    }
    for (const element of document.querySelectorAll('[placeholder], [aria-label], [title]')) {
      for (const name of ['aria-label', 'title']) if (!element.closest('tbody, .ck-editor')) check(element.getAttribute(name));
      if (!element.closest('[dir="ltr"]')) check(element.getAttribute('placeholder'));
    }
    return [...found];
  });
}

test.describe('Module 22: Arabic admin', () => {
  test.afterAll(async ({ browser }) => {
    const page = await browser.newPage();
    await setLanguage(page, 'en');
    await page.close();
  });

  // First: the two tests below use up most of the API's per-minute request allowance.
  test('the language is switched from the appearance panel and saved with the account', async ({ page }) => {
    await setLanguage(page, 'ar');
    await signIn(page);

    await page.getByRole('button', { name: 'فتح إعدادات المظهر' }).click();
    await page.getByRole('radio', { name: 'اختيار english' }).click();
    await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
    await expect(page.getByRole('link', { name: 'Dashboard' })).toBeVisible();

    // Another browser with nothing remembered follows the account.
    await page.context().clearCookies();
    await page.evaluate(() => localStorage.clear());
    await signIn(page);
    await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
    await expect(page.getByRole('link', { name: 'Dashboard' })).toBeVisible();
  });

  test('every screen is in Arabic and right to left', async ({ page }) => {
    test.setTimeout(240_000);
    await setLanguage(page, 'ar');
    await signIn(page);
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    await expect(page.locator('html')).toHaveAttribute('lang', 'ar');

    const problems: Record<string, string[]> = {};
    for (const route of ROUTES) {
      await page.goto(`${ADMIN_URL}${route}`);
      await page.waitForLoadState('networkidle');
      const english = await englishOnScreen(page);
      if (english.length) problems[route] = english;
      if (['/', '/leads', '/settings/email', '/home'].includes(route)) await test.info().attach(route, { body: await page.screenshot(), contentType: 'image/png' });
      if (process.env.E2E_SHOTS) await page.screenshot({ path: `${process.env.E2E_SHOTS}/${route.replace(/\W+/g, '_') || 'home'}.png` });
    }
    expect(problems).toEqual({});
  });

  test('the main add forms are in Arabic, with their validation messages', async ({ page }) => {
    test.setTimeout(120_000);
    await setLanguage(page, 'ar');
    await signIn(page);

    const forms: [string, string][] = [
      ['/users', 'إضافة مستخدم'],
      ['/careers', 'إضافة وظيفة'],
      ['/news', 'إضافة مقال'],
      ['/services', 'إضافة خدمة'],
      ['/redirects', 'إضافة إعادة توجيه'],
      ['/site-content', 'إضافة مكتب'],
    ];
    const problems: Record<string, string[]> = {};
    for (const [route, button] of forms) {
      await page.goto(`${ADMIN_URL}${route}`);
      await page.waitForLoadState('networkidle');
      await page.getByRole('button', { name: button }).first().click();
      const dialog = page.getByRole('dialog');
      await expect(dialog).toBeVisible();
      // Saving the empty form shows the validation messages.
      await dialog.locator('button[type="submit"]').click();
      await page.waitForTimeout(500);
      const english = await englishOnScreen(page);
      if (english.length) problems[route] = english;
      await test.info().attach(route, { body: await page.screenshot(), contentType: 'image/png' });
    }
    expect(problems).toEqual({});
  });
});
