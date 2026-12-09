import { describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import type { EstimatorApi, TestimonialApi } from '@/src/mappers/estimator';
import { getLabels } from '@/src/lib/i18n/dictionaries';

const mockEstimatorClient = vi.fn((props: Record<string, unknown>) => (
    <div data-testid="estimator-client" data-variant={String(props.variant ?? '')} data-service-id={String(props.serviceId ?? '')} />
));

vi.mock('./EstimatorClient', () => ({
    EstimatorClient: (props: Record<string, unknown>) => mockEstimatorClient(props),
}));

import { EstimatorBlock } from './EstimatorBlock';

const testimonial: TestimonialApi = {
    quote: 'Clear timelines and direct partner access.',
    rating: 5,
    name: 'Omar Al-Salem',
    role: 'CFO',
    company: 'Sample Contracting',
};

const approvedEstimator: EstimatorApi = {
    currency: 'SAR',
    disclaimer: 'Estimate only.',
    questions: [{ id: 'revenue', title: 'Annual revenue', type: 'currency' }],
};

describe('EstimatorBlock', () => {
    it('renders the estimator band with testimonial and contact CTA card when not approved', async () => {
        mockEstimatorClient.mockClear();
        const labels = getLabels('en');
        const html = renderToStaticMarkup(await EstimatorBlock({ lang: 'en', estimator: null, testimonial, variant: 'home' }));

        expect(mockEstimatorClient).not.toHaveBeenCalled();
        expect(html).toContain('bg-bg-page');
        expect(html).not.toContain('bg-bg-hero');
        expect(html).toContain(testimonial.quote);
        expect(html).toContain(testimonial.name);
        expect(html).toContain(labels.estimator.fallbackTitle);
        expect(html).toContain(labels.estimator.fallbackBody);
        expect(html).toContain(`href="/en/contact"`);
        expect(html).toContain(labels.estimator.fallbackCta);
        // The band has no form, so it must not reuse the quote dialog's "choose the service and leave your details" line,
        // and the fallback line appears once (as the band intro, not repeated in the card).
        expect(html).not.toContain(labels.quote.description);
        expect(html.split(labels.estimator.fallbackBody).length - 1).toBe(1);
    });

    it('renders the estimator band with CTA card and no testimonial when both are absent', async () => {
        mockEstimatorClient.mockClear();
        const labels = getLabels('ar');
        const html = renderToStaticMarkup(await EstimatorBlock({ lang: 'ar', estimator: null, testimonial: null }));

        expect(mockEstimatorClient).not.toHaveBeenCalled();
        expect(html).toContain('bg-bg-page');
        expect(html).not.toContain('bg-bg-hero');
        expect(html).not.toContain('<figure');
        expect(html).toContain(labels.estimator.fallbackTitle);
        expect(html).toContain(labels.estimator.fallbackBody);
        expect(html).toContain(`href="/ar/contact"`);
        expect(html).toContain(labels.estimator.fallbackCta);
    });

    it('falls back to the band with CTA card when approved but no testimonial exists', async () => {
        mockEstimatorClient.mockClear();
        const html = renderToStaticMarkup(await EstimatorBlock({ lang: 'en', estimator: approvedEstimator, testimonial: null }));

        expect(mockEstimatorClient).not.toHaveBeenCalled();
        expect(html).toContain('bg-bg-page');
        expect(html).not.toContain('<figure');
        expect(html).toContain(`href="/en/contact"`);
    });

    it('renders the interactive estimator when approved and a testimonial is present', async () => {
        mockEstimatorClient.mockClear();
        const html = renderToStaticMarkup(
            await EstimatorBlock({ lang: 'en', estimator: approvedEstimator, testimonial, variant: 'page', serviceId: 'svc-1' }),
        );

        expect(mockEstimatorClient).toHaveBeenCalledTimes(1);
        expect(html).toContain('data-testid="estimator-client"');
        expect(html).toContain('data-variant="page"');
        expect(html).toContain('data-service-id="svc-1"');
    });
});
