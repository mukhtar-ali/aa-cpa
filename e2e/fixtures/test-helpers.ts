import { Page, expect } from '@playwright/test';

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing env var ${name}. Set E2E_ADMIN_EMAIL and E2E_ADMIN_PASSWORD (the seeded super-admin) before running e2e.`);
  }
  return value;
}

// Credentials come from the environment so no secrets are committed.
export const TEST_CREDENTIALS = {
  get email() {
    return requireEnv('E2E_ADMIN_EMAIL');
  },
  get password() {
    return requireEnv('E2E_ADMIN_PASSWORD');
  },
};

/**
 * Pins this browser's admin language (and so its direction) without saving it on the account: the language cookie, and
 * the language the profile answers with (feature 005). Call again to change it, then load a page.
 */
export async function useAdminLanguage(page: Page, adminLanguage: 'ar' | 'en') {
  const context = page.context();
  await context.addCookies([{ name: 'admin_lang', value: adminLanguage, url: 'http://localhost:3002' }]);
  await context.route('**/api/auth/me', async (route) => {
    try {
      const response = await route.fetch();
      if (!response.ok()) return await route.fulfill({ response });
      await route.fulfill({ response, json: { ...(await response.json()), adminLanguage } });
    } catch {
      // The page moved on or closed while the request was in flight: there is nobody left to answer.
      await route.abort().catch(() => undefined);
    }
  });
}

/** Most specs read the English admin, while new accounts default to Arabic. `22-admin-arabic.spec.ts` covers Arabic. */
export const useEnglishAdmin = (page: Page) => useAdminLanguage(page, 'en');

export async function loginAsAdmin(page: Page, email = TEST_CREDENTIALS.email, password = TEST_CREDENTIALS.password) {
  await useEnglishAdmin(page);
  await page.goto('http://localhost:3002/sign-in');
  await page.waitForLoadState('domcontentloaded');

  // If already logged in, we will be redirected to dashboard
  if (page.url().includes('/sign-in')) {
    const emailInput = page.locator('input[type="email"]');
    const passwordInput = page.locator('input[type="password"]');
    const submitBtn = page.getByRole('button', { name: /sign in/i });

    await emailInput.fill(email);
    await passwordInput.fill(password);
    await submitBtn.click();

    // Wait for redirect to dashboard
    await expect(page).not.toHaveURL(/\/sign-in/, { timeout: 10000 });
  }
}

export const ADMIN_URL = 'http://localhost:3002';
export const WEB_URL = 'http://localhost:3000';
export const API_URL = process.env.API_BASE_URL ?? 'http://localhost:3001';

/** Types both languages into one bilingual field of a content form (`name` is the field path with dashes). */
export async function fillBilingual(page: Page, name: string, ar: string, en: string) {
  await page.getByTestId(`${name}-input-ar`).fill(ar);
  await page.getByTestId(`${name}-tab-en`).click();
  await page.getByTestId(`${name}-input-en`).fill(en);
}

/** Saves a block of page content and waits for the API to accept it. */
export async function saveSection(page: Page, type: string) {
  const saved = page.waitForResponse((res) => res.url().endsWith(`/api/admin/sections/${type}`) && res.request().method() === 'PUT');
  await page.getByTestId(`section-save-${type}`).click();
  expect((await saved).status()).toBe(200);
}
