import { PermissionEnum } from '@repo/shared';
import { redactStats } from './dashboard.service';

// QA round 2: a user with no permissions saw recent enquiry names and site totals on the dashboard.
const full = {
    users: { total: 4 },
    services: { total: 9, published: 8, draft: 1 },
    sectors: { total: 6, published: 6, draft: 0 },
    news: { total: 3, published: 2, draft: 1 },
    jobs: { total: 2, published: 2, draft: 0, pendingApplications: 5 },
    leads: { total: 7, new7d: 3 },
    applications: { total: 5, new7d: 2 },
    outbox: { failed: 1 },
    contact: { new: 7 },
    activity: { pageviewsToday: 120, errorsToday: 2 },
    pageviewsTrend: [{ date: '2026-12-01', count: 100 }],
    recentActivity: [
        { id: 'c1', type: 'contact' as const, label: 'سارة الحربي', subLabel: 'Contact submission', createdAt: '2026-12-01' },
        { id: 'a1', type: 'application' as const, label: 'Applicant', subLabel: 'Auditor', createdAt: '2026-12-01' },
    ],
    contentByType: [
        { type: 'news' as const, total: 3, published: 2 },
        { type: 'jobs' as const, total: 2, published: 2 },
    ],
    recentContent: { news: [{ id: 'n1', title: 'x', isPublished: true, updatedAt: '' }], jobs: [] },
};

describe('dashboard stats redaction', () => {
    it('a user with no permissions gets no names and no totals', () => {
        const out = redactStats(full, new Set());
        expect(JSON.stringify(out)).not.toContain('سارة');
        expect(out.recentActivity).toEqual([]);
        expect(out.contact.new).toBe(0);
        expect(out.users.total).toBe(0);
        expect(out.activity.pageviewsToday).toBe(0);
        expect(out.recentContent.news).toEqual([]);
    });

    it('each permission unlocks only its own area', () => {
        const out = redactStats(full, new Set([PermissionEnum.AdminPortalLeadsView, PermissionEnum.AdminPortalCareersView]));
        expect(out.recentActivity.map((i) => i.type)).toEqual(['contact']);
        expect(out.contact.new).toBe(7);
        expect(out.jobs.total).toBe(2);
        expect(out.jobs.pendingApplications).toBe(0);
        expect(out.news.total).toBe(0);
    });
});
