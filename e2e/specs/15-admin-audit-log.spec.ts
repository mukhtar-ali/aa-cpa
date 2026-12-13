import AxeBuilder from '@axe-core/playwright';
import { test, expect, type Page } from '@playwright/test';
import { ADMIN_URL, API_URL, loginAsAdmin, useAdminLanguage } from '../fixtures/test-helpers';

/**
 * Feature 005 quickstart Q1 (Story 1), the browser part: A (super-admin) makes changes, finds each one in the Audit Log
 * with the filters, sees the before/after values and the sign-in attempts; B (limited user) has no Audit Log at all.
 * The full action matrix, the fail-closed rule and the "no update/delete route" check are API e2e specs.
 */
const LIMITED_EMAIL = process.env.E2E_LIMITED_EMAIL;
const LIMITED_PASSWORD = process.env.E2E_LIMITED_PASSWORD;

async function openAuditLog(page: Page, lang: 'ltr' | 'rtl' = 'ltr') {
  // Leave the open screen first: on seeing the new language it reloads itself, which cuts off the next navigation.
  await page.goto('about:blank')
  await useAdminLanguage(page, lang === 'rtl' ? 'ar' : 'en')
  await page.goto(`${ADMIN_URL}/audit`)
  await expect(page.getByRole('heading', { level: 1 })).toContainText(lang === 'rtl' ? 'سجل التدقيق' : 'Audit log')
}

test.describe('Module 15: Audit Log (feature 005, Q1)', () => {
  test('a redirect change and three failed sign-ins appear in the log, findable by filter and email', async ({ page, request }) => {
    const ghost = `ghost-${Date.now()}@example.test`
    for (let i = 0; i < 3; i++) {
      await request.post(`${API_URL}/api/auth/login`, { data: { email: ghost, password: 'Wrong-pass-1' } })
    }

    await loginAsAdmin(page)
    const fromPath = `/audit-e2e-${Date.now()}`
    await page.goto(`${ADMIN_URL}/redirects`)
    await page.getByRole('button', { name: /add redirect/i }).first().click()
    const dialog = page.getByRole('dialog')
    await dialog.getByLabel(/from/i).first().fill(fromPath)
    await dialog.getByLabel(/to/i).first().fill('/ar/about')
    await dialog.getByRole('button', { name: /save|create/i }).click()
    await expect(dialog).toBeHidden()

    await openAuditLog(page)
    await page.getByLabel('Search by item name or email').fill(fromPath)
    const row = page.getByRole('row', { name: new RegExp(fromPath) })
    await expect(row).toContainText('Redirect added', { timeout: 60_000 })

    await row.click()
    const sheet = page.getByRole('dialog', { name: 'Event details' })
    await expect(sheet.getByRole('cell', { name: 'fromPath' })).toBeVisible()
    await expect(sheet.getByRole('cell', { name: fromPath })).toBeVisible()
    await page.keyboard.press('Escape')

    await page.getByLabel('Search by item name or email').fill(ghost)
    await expect(page.getByRole('row', { name: /Failed sign-in/ })).toHaveCount(3)
  })

  test('the action filter narrows the list', async ({ page }) => {
    await loginAsAdmin(page)
    await openAuditLog(page)
    await page.getByRole('combobox', { name: 'Action' }).click()
    await page.getByRole('option', { name: 'Redirect added' }).click()
    const rows = page.getByRole('row').filter({ hasNotText: 'Time' })
    await expect(rows.first()).toContainText('Redirect added')
    for (const text of await rows.allInnerTexts()) expect(text).toContain('Redirect added')
  })

  for (const dir of ['ltr', 'rtl'] as const) {
    test(`has no serious accessibility problems (${dir})`, async ({ page }) => {
      await loginAsAdmin(page)
      await openAuditLog(page, dir)
      // Colours read while something is still fading in come out lighter than they end up.
      await page.evaluate(() => Promise.all(document.getAnimations().filter((a) => a.effect?.getTiming().iterations !== Infinity).map((a) => a.finished)))
      const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()
      const serious = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical')
      expect(serious.map((v) => `${v.id}: ${v.nodes[0]?.target.join(' ')}`)).toEqual([])
    })
  }

  test.describe('as a user without audit.view', () => {
    test.skip(!LIMITED_EMAIL || !LIMITED_PASSWORD, 'Set E2E_LIMITED_EMAIL and E2E_LIMITED_PASSWORD to run.')

    test('sees no Audit Log in the menu and is refused at its address', async ({ page }) => {
      await loginAsAdmin(page, LIMITED_EMAIL!, LIMITED_PASSWORD!)
      await expect(page.locator('[data-sidebar="sidebar"]').getByRole('link', { name: 'Audit log' })).toHaveCount(0)
      await page.goto(`${ADMIN_URL}/audit`)
      await expect(page).toHaveURL(/\/403/)
    })
  })
})
