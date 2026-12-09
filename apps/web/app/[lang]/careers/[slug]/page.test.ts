import { describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { getLabels } from '@/src/lib/i18n/dictionaries';
import type { JobDetailApi } from '@/src/mappers/careers';

const mockApiGet = vi.fn();
const mockTryGetPage = vi.fn();

vi.mock('next/navigation', () => ({
    notFound: vi.fn(() => {
        throw new Error('NOT_FOUND');
    }),
    permanentRedirect: vi.fn((url: string) => {
        throw new Error(`REDIRECT:${url}`);
    }),
}));

vi.mock('@/src/lib/api/client', () => ({
    ApiError: class ApiError extends Error {
        isNotFound = false;
    },
    apiGet: (...args: unknown[]) => mockApiGet(...args),
}));

vi.mock('@/src/lib/api/pages', () => ({
    tryGetPage: (...args: unknown[]) => mockTryGetPage(...args),
}));

vi.mock('@/src/components/ApplyForm', () => ({
    ApplyForm: () => null,
}));

import JobPage from './page';

const closedJob: JobDetailApi = {
    id: 'job-1',
    slug: 'senior-auditor',
    title: 'Senior Auditor',
    department: 'Audit',
    city: 'Riyadh',
    contract: 'Full-time',
    experience: '3–5 years',
    body: '<p>Role overview</p>',
    responsibilities: [],
    requirements: [],
    isOpen: false,
};

describe('JobPage careers breadcrumb and back-to-jobs button', () => {
    it.each(['ar', 'en'] as const)('uses careers.breadcrumb in the breadcrumb and keeps careers.backToJobs for the closed-job button (%s)', async (lang) => {
        mockApiGet.mockResolvedValue(closedJob);
        mockTryGetPage.mockResolvedValue(null);

        const labels = getLabels(lang);
        const html = renderToStaticMarkup(
            await JobPage({ params: Promise.resolve({ lang, slug: 'senior-auditor' }) }),
        );

        const navMatch = html.match(/<nav[^>]*>[\s\S]*?<\/nav>/);
        expect(navMatch).not.toBeNull();
        const navHtml = navMatch![0];
        const restHtml = html.replace(navHtml, '');

        expect(navHtml).toContain(`href="/${lang}/careers"`);
        expect(navHtml).toContain(`>${labels.careers.breadcrumb}</a>`);
        expect(navHtml).not.toContain(labels.careers.backToJobs);

        expect(restHtml).toContain(`href="/${lang}/careers"`);
        expect(restHtml).toContain(labels.careers.backToJobs);
    });
});
