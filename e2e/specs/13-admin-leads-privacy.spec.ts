import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { loginAsAdmin } from '../fixtures/test-helpers';

test.describe('Module 13: Admin Leads, PDPL Data Rights, Outbox & Estimator', () => {
  test.beforeEach(async ({ page }) => {
    await loginAsAdmin(page);
  });

  test('TC-LEAD-01: Navigating to /leads displays the inquiries list, CSV export and the PDPL tools', async ({ page }) => {
    await page.goto('http://localhost:3002/leads');
    await expect(page.getByRole('heading', { name: 'Inquiries' })).toBeVisible();
    await expect(page.getByRole('button', { name: /export csv/i })).toBeVisible();
    await page.getByLabel('Filter by source').click();
    await expect(page.getByRole('option', { name: 'Quote request' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('pdpl-export-btn')).toBeVisible();
    await expect(page.getByTestId('pdpl-erase-btn')).toBeVisible();
  });

  test('TC-EST-01: Navigating to /estimator displays the fee estimator and its approval status', async ({ page }) => {
    await page.goto('http://localhost:3002/estimator');
    await expect(page.getByRole('heading', { name: 'Fee Estimator', level: 1 })).toBeVisible();
    await expect(page.getByTestId('section-save-estimator-config')).toBeVisible();
    await expect(page.getByRole('combobox', { name: /approval status/i })).toBeVisible();
  });
});

/** Feature 005, quickstart Q5 (Story 6): bulk changes, the history of a lead and one-click follow-up. */
test.describe('Module 13: Working through leads (feature 005, Q5)', () => {
  const API_URL = process.env.API_BASE_URL ?? 'http://localhost:3001';
  const ADMIN_URL = 'http://localhost:3002';

  test('changes several leads at once, names the one that is gone, and keeps a history with follow-ups', async ({ page, context }) => {
    test.setTimeout(120_000);
    await loginAsAdmin(page);
    // WhatsApp itself is never contacted by the test.
    await context.route('https://wa.me/**', (route) => route.fulfill({ contentType: 'text/html', body: 'WhatsApp' }));

    const tag = `Q5 ${Date.now().toString(36)}`;
    const people = [1, 2, 3].map((n) => ({ fullName: `${tag} person ${n}`, email: `q5-${Date.now()}-${n}@example.test` }));
    for (const person of people) {
      const sent = await page.request.post(`${API_URL}/api/contact`, {
        data: { ...person, mobile: '0551234567', message: 'Please call me about an audit.', consent: true, startedAt: Date.now() - 30_000 },
      });
      expect(sent.status()).toBe(201);
    }

    await page.goto(`${ADMIN_URL}/leads`);
    // The list follows the search box after a short pause, and a new search clears any selection: wait for its answer
    // first. Without that, a list that already holds just these three inquiries looks done before the search applies.
    const searched = page.waitForResponse((res) => res.url().includes('/api/admin/leads?') && res.url().includes('q='));
    await page.getByLabel('Search inquiries').fill(tag);
    await searched;
    await expect(page.getByTestId(/^lead-row-/)).toHaveCount(3);
    await page.getByRole('checkbox', { name: 'Select all on this page' }).click();
    await expect(page.getByTestId('lead-bulk-bar')).toContainText('3 selected');
    await page.getByRole('combobox', { name: 'New status' }).click();
    await page.getByRole('option', { name: 'contacted' }).click();
    await page.getByRole('combobox', { name: 'New assignee' }).click();
    await page.getByRole('option', { name: 'E2E admin' }).click();
    await page.getByRole('button', { name: 'Apply' }).click();
    await expect(page.getByRole('alertdialog')).toContainText('Change 3 inquiries?');

    // One of them disappears between choosing and confirming.
    const token = await page.evaluate(() => localStorage.getItem('admin_access_token'));
    const erased = await page.request.post(`${API_URL}/api/admin/privacy/erase`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { email: people[2].email, confirm: true },
    });
    expect(erased.ok()).toBeTruthy();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Change' }).click();
    const result = page.getByTestId('lead-bulk-result');
    await expect(result).toContainText('2 changed, 1 failed');
    await expect(result).toContainText(`${people[2].fullName}: It no longer exists`);

    const name = people[0].fullName;
    await page.getByRole('button', { name: `Details of ${name}` }).click();
    const history = page.getByRole('list', { name: 'History' });
    await expect(history).toContainText('Status changed from new to contacted');
    await expect(history).toContainText('Assigned to E2E admin');
    await page.getByRole('textbox', { name: 'Internal note' }).fill('Called and left a message');
    await page.getByRole('button', { name: 'Add note' }).click();
    await expect(history).toContainText('Note: Called and left a message');

    await expect(page.getByRole('link', { name: `Email ${name}` })).toHaveAttribute('href', /^mailto:q5-.*\?subject=.+&body=.+/);
    const whatsapp = page.getByRole('link', { name: `WhatsApp ${name}` });
    await expect(whatsapp).toHaveAttribute('href', /^https:\/\/wa\.me\/966551234567\?text=.+/);
    const popup = context.waitForEvent('page');
    await whatsapp.click();
    await (await popup).close();
    await expect(history).toContainText('Follow-up started by WhatsApp');

    const { violations } = await new AxeBuilder({ page }).include('[data-testid="leads-feature"]').analyze();
    expect(violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => `${v.id}: ${v.nodes[0]?.target}`)).toEqual([]);

    // The greetings are edited under Settings, and the next link uses them.
    await page.goto(`${ADMIN_URL}/settings/notifications`);
    const greeting = `Hi {name}, ${tag}`;
    const arabic = page.getByLabel('WhatsApp message (Arabic)');
    await arabic.fill(greeting);
    await page.getByRole('button', { name: 'Save follow-up messages' }).click();
    await expect(page.getByText('Follow-up messages saved')).toBeVisible();
    await page.goto(`${ADMIN_URL}/leads`);
    await page.getByLabel('Search inquiries').fill(tag);
    await expect(page.getByRole('link', { name: `WhatsApp ${name}` })).toHaveAttribute('href', new RegExp(encodeURIComponent(tag)));
  });
});
