'use client';

import { useActionState, useRef } from 'react';
import { usePathname } from 'next/navigation';
import { EstimatorSection } from '@repo/design-system/sections';
import type { EstimatorLabels, EstimatorQuestion, EstimatorQuoteServerState, Testimonial } from '@repo/design-system/types';
import { estimate, requestQuote, requestQuoteAction } from '@/src/actions/estimator';
import type { EstimatorQuoteActionState } from '@/src/actions/estimator-core';
import { track } from '@/src/lib/analytics';
import type { Labels, Lang } from '@/src/lib/i18n/dictionaries';
import { rangeBand } from '@/src/mappers/estimator';
import { ConsentText } from './ConsentText';
import { useHumanCheck } from './HumanCheck';

interface Props {
    lang: Lang;
    labels: Labels['estimator'];
    contactLabels: Labels['contactForm'];
    questions: EstimatorQuestion[];
    estimatorLabels: EstimatorLabels;
    testimonial: Testimonial;
    /** Service the page is about, passed along with the quote request for the lead. */
    serviceId?: string;
    variant?: 'home' | 'page';
}

const INITIAL_STATE: EstimatorQuoteActionState = { ok: false };

function toServerState(state: EstimatorQuoteActionState, labels: Labels['estimator'], contactLabels: Labels['contactForm']): EstimatorQuoteServerState | undefined {
    if (!state.submitted) return undefined;
    if (state.ok) return { status: 'sent' };
    const hasFieldErrors = Boolean(state.fieldErrors && Object.keys(state.fieldErrors).length > 0);
    const failureMessage =
        state.error === 'rateLimited'
            ? contactLabels.rateLimited
            : state.error === 'humanCheck'
              ? contactLabels.humanCheckNoJs
              : !hasFieldErrors
                ? labels.error
                : null;
    return {
        status: hasFieldErrors ? 'idle' : 'failed',
        values: state.values,
        errors: state.fieldErrors,
        failureMessage,
        answers: state.answers,
        range: state.range,
        startedAt: state.startedAt,
    };
}

/** Binds the design-system estimator to the `estimate` and `requestQuote` Server Actions and fires the analytics events. */
export function EstimatorClient({ lang, labels, contactLabels, questions, estimatorLabels, testimonial, serviceId, variant }: Props) {
    const pathname = usePathname();
    const startedAt = useRef(Date.now());
    const challenge = useHumanCheck();
    const [actionState, formAction] = useActionState(requestQuoteAction, INITIAL_STATE, pathname);
    return (
        <EstimatorSection
            variant={variant}
            heading={labels.heading}
            intro={labels.intro}
            testimonial={testimonial}
            ratingLabel={labels.rating}
            estimator={{
                title: labels.cardTitle,
                intro: labels.cardIntro,
                locale: lang,
                config: {
                    // Figma shows an example amount in the empty revenue box.
                    questions: questions.map((question, i) => (i === 0 && question.kind !== 'choice' && !question.placeholder ? { ...question, placeholder: labels.amountPlaceholder } : question)),
                    labels: estimatorLabels,
                    currency: 'SAR',
                    estimate: async (answers) => {
                        const result = await estimate(lang, answers);
                        if (!result.ok || !result.range) throw new Error(result.error ?? 'generic');
                        track('estimate_completed', { ...(serviceId ? { service_id: serviceId } : {}), lang });
                        return { min: result.range.min, max: result.range.max };
                    },
                    quote: {
                        label: labels.quote,
                        fields: {
                            name: labels.name,
                            mobile: labels.mobile,
                            email: labels.email,
                            consent: <ConsentText lang={lang} labels={contactLabels} />,
                        },
                        submitLabel: labels.submit,
                        successMessage: labels.success,
                        challenge,
                        verifyMessage: contactLabels.verify,
                        tooLongMessage: contactLabels.tooLong,
                        action: formAction,
                        landingPath: pathname,
                        hiddenFields: { lang },
                        serverState: toServerState(actionState, labels, contactLabels),
                        onSubmit: async (data, answers, range) => {
                            const result = await requestQuote(lang, { ...data, answers, range, startedAt: startedAt.current, landingPath: pathname });
                            if (!result.ok) {
                                if (result.fieldErrors && Object.keys(result.fieldErrors).length > 0) {
                                    return { fieldErrors: result.fieldErrors };
                                }
                                if (result.error === 'humanCheck') return { message: contactLabels.verify };
                                return { message: result.error === 'rateLimited' ? contactLabels.rateLimited : labels.error };
                            }
                            track('quote_requested', { ...(serviceId ? { service_id: serviceId } : {}), range_band: rangeBand(range.min), lang });
                        },
                    },
                },
            }}
        />
    );
}
