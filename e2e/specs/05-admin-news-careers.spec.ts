import { test, expect } from '@playwright/test';
import { loginAsAdmin } from '../fixtures/test-helpers';

test.describe('Module 5: Admin News & Careers Management', () => {
  test.beforeEach(async ({ page }) => {
    await loginAsAdmin(page);
  });

  test('TC-NEWS-01: Navigating to /news renders News list and action buttons', async ({ page }) => {
    await page.goto('http://localhost:3002/news');
    await expect(page.getByRole('heading', { name: /articles/i }).first()).toBeVisible();
    await expect(page.getByRole('button', { name: /add article|add news/i })).toBeVisible();
  });

  test('TC-NEWS-02: Successfully creates a bilingual news article', async ({ page }) => {
    await page.goto('http://localhost:3002/news');
    await page.getByRole('button', { name: /add article|add news/i }).click();

    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();

    const uniqueSlug = `tech-breakthrough-${Date.now().toString().slice(-4)}`;

    // Fill English tab
    await dialog.getByRole('tab', { name: 'EN' }).click();
    await dialog.locator('input[name="title.en"]').fill('Tech Breakthrough Announced');
    await dialog.locator('textarea[name="excerpt.en"]').fill('A major milestone in software automation.');

    // Fill Arabic tab
    await dialog.getByRole('tab', { name: 'AR' }).click();
    await dialog.locator('input[name="title.ar"]').fill('إعلان إنجاز تقني جديد');
    await dialog.locator('textarea[name="excerpt.ar"]').fill('إنجاز غير مسبوق في أتمتة الأنظمة البرمجية.');

    // Fill Slug
    await dialog.locator('input[placeholder*="auto-generated"]').fill(uniqueSlug);

    // Toggle Published Switch
    const publishSwitch = dialog.getByRole('switch', { name: 'Published' });
    if (await publishSwitch.getAttribute('aria-checked') === 'false') {
      await publishSwitch.click();
    }

    // Submit form
    const submitBtn = dialog.locator('button[type="submit"]');
    await submitBtn.click();

    // Dialog should close
    await expect(dialog).not.toBeVisible({ timeout: 12000 });

    // Article should appear in cards or table
    await expect(page.locator('[data-slot="card"], table, main').first()).toContainText('Tech Breakthrough Announced');
  });

  test('TC-JOBS-01: Navigating to /careers renders Careers management and Add Job button', async ({ page }) => {
    await page.goto('http://localhost:3002/careers');
    await expect(page.getByRole('heading', { name: /career|job/i }).first()).toBeVisible();
    await expect(page.getByRole('button', { name: /add job/i })).toBeVisible();
  });

  test('TC-JOBS-02: Successfully creates a new bilingual job vacancy', async ({ page }) => {
    await page.goto('http://localhost:3002/careers');
    await page.getByRole('button', { name: /add job/i }).click();

    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();

    const uniqueSlug = `senior-qa-lead-${Date.now().toString().slice(-4)}`;

    // Fill English tab
    await dialog.getByRole('tab', { name: 'EN' }).click();
    await dialog.locator('input[name="title.en"]').fill('Senior QA Automation Lead');
    await dialog.locator('input[name="location.en"]').fill('Remote');
    await dialog.locator('textarea[name="summary.en"]').fill('Lead our browser automation and testing efforts.');

    // Fill Arabic tab
    await dialog.getByRole('tab', { name: 'AR' }).click();
    await dialog.locator('input[name="title.ar"]').fill('قائد مهندسي ضمان الجودة');
    await dialog.locator('input[name="location.ar"]').fill('عن بعد');
    await dialog.locator('textarea[name="summary.ar"]').fill('قيادة استراتيجية الاختبار الآلي وجودة النظم البرمجية.');

    // Fill Slug
    await dialog.locator('input[name="slug"]').fill(uniqueSlug);

    // A job belongs to a department
    await dialog.getByRole('combobox', { name: /department/i }).click();
    await page.getByRole('option').first().click();

    // Toggle Published Switch
    const publishSwitch = dialog.getByRole('switch', { name: 'Published' });
    if (await publishSwitch.getAttribute('aria-checked') === 'false') {
      await publishSwitch.click();
    }

    // Submit form
    const submitBtn = dialog.locator('button[type="submit"]');
    await submitBtn.click();

    // Dialog should close
    await expect(dialog).not.toBeVisible({ timeout: 12000 });

    // Job should appear
    await expect(page.locator('[data-slot="card"], table, main').first()).toContainText('Senior QA Automation Lead');
  });

  test('TC-JOBS-03: Applications tab or screen is accessible', async ({ page }) => {
    await page.goto('http://localhost:3002/careers');
    const appsTab = page.getByRole('tab', { name: /application/i });
    if (await appsTab.isVisible()) {
      await appsTab.click();
      await expect(appsTab).toHaveAttribute('data-state', 'active');
    }
  });
});

/** Feature 005, quickstart Q6 (Story 7): read a CV inside the admin, then reject several applications at once. */
test.describe('Module 5: Reviewing applications (feature 005, Q6)', () => {
  const API_URL = process.env.API_BASE_URL ?? 'http://localhost:3001';
  const ADMIN_URL = 'http://localhost:3002';

  test('shows a PDF CV in the admin, offers a Word CV as a download, and rejects three applications', async ({ page }) => {
    test.setTimeout(120_000);
    await loginAsAdmin(page);
    const token = await page.evaluate(() => localStorage.getItem('admin_access_token'));
    const headers = { Authorization: `Bearer ${token}` };
    const tag = `Q6 ${Date.now().toString(36)}`;
    const slug = tag.toLowerCase().replace(' ', '-');

    const department = await page.request.post(`${API_URL}/api/admin/job-departments`, {
      headers,
      data: { name: { ar: `قسم ${tag}`, en: `Team ${tag}` }, slug: `${slug}-team` },
    });
    expect(department.ok()).toBeTruthy();
    const departmentBody = await department.json();
    const created = await page.request.post(`${API_URL}/api/admin/jobs`, {
      headers,
      data: {
        slug,
        title: { ar: `وظيفة ${tag}`, en: `Role ${tag}` },
        summary: { ar: 'وصف', en: 'About the role' },
        body: { ar: 'تفاصيل', en: 'Details' },
        location: { ar: 'الرياض', en: 'Riyadh' },
        departmentId: departmentBody.id ?? departmentBody.department.id,
        employmentType: 'full_time',
      },
    });
    expect(created.ok(), await created.text()).toBeTruthy();
    const { job } = await created.json();
    const published = await page.request.put(`${API_URL}/api/admin/jobs/${job.id}/publish`, { headers, data: { isPublished: true } });
    expect(published.ok()).toBeTruthy();

    const pdf = Buffer.from(
      '%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 200 200]>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF',
    );
    const word = Buffer.concat([Buffer.from([0x50, 0x4b, 0x03, 0x04]), Buffer.from('word/document.xml')]);
    const people = [
      { name: `${tag} Amal`, file: 'amal.pdf', type: 'application/pdf', body: pdf },
      { name: `${tag} Badr`, file: 'badr.docx', type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', body: word },
      { name: `${tag} Camelia`, file: 'camelia.pdf', type: 'application/pdf', body: pdf },
    ];
    for (const [index, person] of people.entries()) {
      const sent = await page.request.post(`${API_URL}/api/jobs/${slug}/apply`, {
        multipart: {
          fullName: person.name,
          email: `q6-${Date.now()}-${index}@example.test`,
          mobile: '0551234567',
          consent: 'true',
          startedAt: String(Date.now() - 30_000),
          resume: { name: person.file, mimeType: person.type, buffer: person.body },
        },
      });
      expect(sent.status()).toBe(201);
    }

    await page.goto(`${ADMIN_URL}/careers?tab=applications`);
    // The search applies a moment after typing and clears any selection, so wait for its answer before going on.
    const searched = page.waitForResponse((res) => res.url().includes('/api/admin/applications?q='));
    await page.getByLabel('Search applications').fill(tag);
    await searched;
    for (const person of people) await expect(page.getByRole('checkbox', { name: `Select ${person.name}` })).toBeVisible();
    await expect(page.getByRole('button', { name: `View CV of ${people[1].name}` })).toHaveCount(0);
    await expect(page.getByRole('button', { name: `Download CV of ${people[1].name}` })).toBeVisible();

    // The frame's own request must be answered as something the browser shows and the admin may frame.
    const shown = page.waitForResponse((res) => res.url().includes('/api/files/download') && res.url().includes('disposition=inline'));
    await page.getByRole('button', { name: `View CV of ${people[0].name}` }).click();
    const response = await shown;
    expect(response.status()).toBe(200);
    expect(response.headers()['content-disposition']).toMatch(/^inline;/);
    expect(response.headers()['content-security-policy']).toBe(`frame-ancestors ${ADMIN_URL}`);
    expect(response.headers()['x-frame-options']).toBeUndefined();
    await expect(page.locator(`iframe[title="CV of ${people[0].name}"]`)).toBeVisible();
    await page.screenshot({ path: test.info().outputPath('cv-viewer.png') });
    if (process.env.E2E_SCREENSHOTS) await page.screenshot({ path: `${process.env.E2E_SCREENSHOTS}/cv-viewer.png` });
    await page.keyboard.press('Escape');

    await page.getByRole('checkbox', { name: 'Select all on this page' }).click();
    await expect(page.getByTestId('application-bulk-bar')).toContainText('3 selected');
    if (process.env.E2E_SCREENSHOTS) {
      await page.screenshot({ path: `${process.env.E2E_SCREENSHOTS}/bulk-desktop.png` });
      await page.setViewportSize({ width: 390, height: 844 });
      await page.screenshot({ path: `${process.env.E2E_SCREENSHOTS}/bulk-phone.png` });
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
      await page.setViewportSize({ width: 1280, height: 720 });
    }
    await page.getByRole('button', { name: 'Reject', exact: true }).click();
    await expect(page.getByRole('alertdialog')).toContainText('A rejected application cannot be moved again.');
    await page.getByRole('alertdialog').getByRole('button', { name: 'Change' }).click();
    await expect(page.getByTestId('application-bulk-result')).toContainText('3 changed.');

    const log = await page.request.get(`${API_URL}/api/admin/audit?action=application.bulk_update`, { headers });
    expect(log.ok()).toBeTruthy();
  });
});
