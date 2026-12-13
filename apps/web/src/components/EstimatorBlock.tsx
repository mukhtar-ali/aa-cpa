import { EstimatorSection } from '@repo/design-system/sections';
import { getLabels, type Lang } from '@/src/lib/i18n/dictionaries';
import { localizeHref } from '@/src/mappers/href';
import { toEstimatorLabels, toEstimatorQuestions, toTestimonial, type EstimatorApi, type TestimonialApi } from '@/src/mappers/estimator';
import { EstimatorClient } from './EstimatorClient';

interface Props {
    lang: Lang;
    /** From the page payload (service detail pages pass it from the services listing). Null when the estimator is not approved. */
    estimator?: EstimatorApi | null;
    testimonial?: TestimonialApi | null;
    serviceId?: string;
    /** The homepage band differs from the one on inner pages (Figma). */
    variant?: 'home' | 'page';
}

/** Estimator section (FR-006). When the estimator is not approved (or the API has none) it keeps the same band with a contact CTA card. */
export async function EstimatorBlock({ lang, estimator, testimonial, serviceId, variant }: Props) {
    const allLabels = getLabels(lang);
    const labels = allLabels.estimator;
    const config = estimator ?? null;
    const t = toTestimonial(testimonial);

    if (!config || config.questions.length === 0 || !t) {
        return (
            <EstimatorSection
                variant={variant}
                heading={allLabels.quote.title}
                intro={labels.fallbackBody}
                testimonial={t}
                ratingLabel={labels.rating}
                cta={{
                    title: labels.fallbackTitle,
                    action: { label: labels.fallbackCta, href: localizeHref(lang, '/contact') },
                }}
            />
        );
    }
    const fallback = { progress: labels.progress, next: labels.next, back: labels.back, start: labels.start, result: labels.result, disclaimer: labels.disclaimer, restart: labels.restart, invalid: labels.invalid, error: labels.error };
    const contactLabels = allLabels.contactForm;
    return <EstimatorClient variant={variant} lang={lang} labels={labels} contactLabels={contactLabels} questions={toEstimatorQuestions(config)} estimatorLabels={toEstimatorLabels(config, fallback)} testimonial={t} serviceId={serviceId} />;
}
