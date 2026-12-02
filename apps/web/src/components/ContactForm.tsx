'use client';

import { useActionState } from 'react';
import { usePathname } from 'next/navigation';
import { ContactFormLayout, type ContactFormValues, type LeadFormServerState } from '@repo/design-system/sections';
import { submitContact, submitContactAction } from '@/src/actions/contact';
import type { ContactActionState } from '@/src/actions/contact-core';
import { track } from '@/src/lib/analytics';
import { ConsentText } from './ConsentText';
import { useHumanCheck } from './HumanCheck';
import type { Labels, Lang } from '@/src/lib/i18n/dictionaries';

interface Props {
    lang: Lang;
    labels: Labels['contactForm'];
    title: string;
    description?: string;
    services: { value: string; label: string }[];
    defaultService?: string;
    successMessage: string;
    aside?: React.ReactNode;
}

const INITIAL_STATE: ContactActionState = { ok: false };

function toServerState(state: ContactActionState, labels: Labels['contactForm']): LeadFormServerState | undefined {
    if (!state.submitted) return undefined;
    if (state.ok) return { status: 'sent' };
    const hasFieldErrors = Boolean(state.fieldErrors && Object.keys(state.fieldErrors).length > 0);
    const failureMessage =
        state.error === 'rateLimited'
            ? labels.rateLimited
            : state.error === 'humanCheck'
              ? labels.humanCheckNoJs
              : !hasFieldErrors
                ? labels.failure
                : null;
    return {
        status: hasFieldErrors ? 'idle' : 'failed',
        values: state.values,
        errors: state.fieldErrors,
        failureMessage,
        startedAt: state.startedAt,
    };
}

/** Binds the design-system contact form to the `submitContact` Server Action and fires `lead_submitted` on success. */
export function ContactForm({ lang, labels, title, description, services, defaultService, successMessage, aside }: Props) {
    const pathname = usePathname();
    const challenge = useHumanCheck();
    const [actionState, formAction] = useActionState(submitContactAction, INITIAL_STATE, pathname);
    const onSubmit = async (values: ContactFormValues) => {
        const result = await submitContact(lang, {
            name: values.name,
            mobile: values.mobile,
            email: values.email,
            service: values.service,
            message: values.message,
            company: values.company,
            consent: values.consent,
            website: values.website,
            startedAt: values.startedAt,
            turnstileToken: values.turnstileToken,
            landingPath: pathname,
        });
        if (!result.ok) {
            if (result.fieldErrors && Object.keys(result.fieldErrors).length > 0) {
                return { fieldErrors: result.fieldErrors };
            }
            if (result.error === 'humanCheck') return { message: labels.verify };
            return { message: result.error === 'rateLimited' ? labels.rateLimited : labels.failure };
        }
        track('lead_submitted', { source: 'contact', ...(values.service ? { service_id: values.service } : {}), lang });
    };

    return (
        <ContactFormLayout
            id="contact-form"
            title={title}
            description={description}
            services={services}
            defaultService={defaultService}
            aside={aside}
            onSubmit={onSubmit}
            action={formAction}
            landingPath={pathname}
            hiddenFields={{ lang }}
            serverState={toServerState(actionState, labels)}
            challenge={challenge}
            messageMinLength={10}
            showCompany
            paired
            labels={{
                name: labels.name,
                mobile: labels.mobile,
                email: labels.email,
                company: labels.company,
                placeholders: { name: labels.namePlaceholder, company: labels.companyPlaceholder, mobile: '05X XXX XXXX', email: 'name@example.com', message: labels.messagePlaceholder },
                service: labels.service,
                servicePlaceholder: labels.servicePlaceholder,
                message: labels.message,
                consentName: labels.consentName,
                consent: <ConsentText lang={lang} labels={labels} />,
                submit: labels.submit,
                required: labels.required,
                invalidMobile: labels.invalidMobile,
                invalidEmail: labels.invalidEmail,
                summaryTitle: labels.summaryTitle,
                success: successMessage,
                failure: labels.failure,
                verify: labels.verify,
                shortMessage: labels.shortMessage,
                tooLong: labels.tooLong,
            }}
        />
    );
}
