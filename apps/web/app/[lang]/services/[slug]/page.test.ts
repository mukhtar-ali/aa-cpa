import { describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import type { ServiceDetailApi } from '@/src/mappers/services';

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

vi.mock('@/src/components/EstimatorBlock', () => ({
    EstimatorBlock: () => null,
}));

import ServicePage from './page';

const baseService: ServiceDetailApi = {
    id: 'svc-1',
    slug: 'local-content',
    title: 'Local content audit',
    summary: 'Raise your local content score.',
    methodology: [{ title: 'Step 1', body: 'Assess' }],
    deliverables: [{ title: 'Certificate' }],
    faqs: [],
};

describe('ServicePage FAQ button visibility', () => {
    it('omits the #faq button and section when the service has no FAQs', async () => {
        mockApiGet.mockResolvedValue({ ...baseService, faqs: [] });
        mockTryGetPage.mockResolvedValue(null);

        const html = renderToStaticMarkup(
            await ServicePage({ params: Promise.resolve({ lang: 'en', slug: 'local-content' }) }),
        );

        expect(html).not.toContain('href="#faq"');
        expect(html).not.toContain('id="faq"');
    });

    it('renders the #faq button pointing to an existing #faq section when the service has FAQs', async () => {
        mockApiGet.mockResolvedValue({
            ...baseService,
            slug: 'external-audit',
            faqs: [{ id: 'faq-1', question: 'How long does it take?', answer: 'Four weeks.' }],
        });
        mockTryGetPage.mockResolvedValue(null);

        const html = renderToStaticMarkup(
            await ServicePage({ params: Promise.resolve({ lang: 'en', slug: 'external-audit' }) }),
        );

        expect(html).toContain('href="#faq"');
        expect(html).toContain('id="faq"');
    });
});
