'use client';

import * as React from 'react';
import { usePathname } from 'next/navigation';
import { QuoteDialog } from '@repo/design-system/quote-dialog';
import type { LeadFormServerState } from '@repo/design-system/sections';
import { submitQuoteRequest, submitQuoteRequestAction } from '@/src/actions/quote';
import type { QuoteActionState } from '@/src/actions/quote-core';
import { track } from '@/src/lib/analytics';
import type { Labels, Lang } from '@/src/lib/i18n/dictionaries';
import { quoteRequestOf } from '@/src/lib/quote-link';
import { ConsentText } from './ConsentText';
import { useHumanCheck } from './HumanCheck';

interface Props {
    lang: Lang;
    labels: Labels;
    services: { id: string; slug: string; title: string }[];
}

const INITIAL_STATE: QuoteActionState = { ok: false };

function toServerState(state: QuoteActionState, labels: Labels['contactForm']): LeadFormServerState | undefined {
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

/**
 * Opens the "get a quote" popup instead of following a quote link, anywhere on the site, and when a visitor arrives on a quote
 * address (a link opened in a new tab). Without JavaScript those links lead to the contact form.
 */
export function QuoteDialogGate({ lang, labels, services }: Props) {
    const pathname = usePathname();
    const challenge = useHumanCheck();
    const [actionState, formAction] = React.useActionState(submitQuoteRequestAction, INITIAL_STATE, pathname);
    const [open, setOpen] = React.useState(Boolean(actionState.submitted));
    const [service, setService] = React.useState<string>();
    const opener = React.useRef<HTMLElement | null>(null);

    const show = React.useCallback(
        (wanted: string | undefined) => {
            setService(services.find((s) => s.slug === wanted || s.id === wanted)?.id);
            setOpen(true);
        },
        [services],
    );

    React.useEffect(() => {
        const onClick = (event: MouseEvent) => {
            if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
            const link = event.target instanceof Element ? event.target.closest('a[href]') : null;
            if (!(link instanceof HTMLAnchorElement) || (link.target && link.target !== '_self')) return;
            const request = quoteRequestOf(link.href, lang, window.location.origin);
            if (!request) return;
            event.preventDefault();
            // A link inside the mobile menu disappears with the menu: focus then returns to the page content.
            opener.current = link.closest('[role="dialog"]') ? document.getElementById('main') : link;
            show(request.service);
        };
        document.addEventListener('click', onClick);
        return () => document.removeEventListener('click', onClick);
    }, [lang, show]);

    // Arriving on a quote address opens the popup once.
    const arrived = React.useRef(false);
    React.useEffect(() => {
        if (arrived.current) return;
        arrived.current = true;
        const request = quoteRequestOf(window.location.href, lang, window.location.origin);
        if (request) show(request.service);
    }, [lang, show]);

    const onOpenChange = (next: boolean) => {
        setOpen(next);
        // So reloading the page does not open the popup again.
        const url = new URL(window.location.href);
        if (!next && url.searchParams.has('quote')) {
            url.searchParams.delete('quote');
            window.history.replaceState(window.history.state, '', url);
        }
    };

    const f = labels.contactForm;
    const q = labels.quote;

    return (
        <QuoteDialog
            open={open}
            onOpenChange={onOpenChange}
            returnFocusRef={opener}
            title={q.title}
            description={q.description}
            closeLabel={q.close}
            services={services.map((s) => ({ value: s.id, label: s.title }))}
            defaultService={service}
            challenge={challenge}
            action={formAction}
            landingPath={pathname}
            hiddenFields={{ lang }}
            serverState={toServerState(actionState, f)}
            onSubmit={async (values) => {
                const result = await submitQuoteRequest(lang, {
                    name: values.name,
                    mobile: values.mobile,
                    email: values.email,
                    company: values.company,
                    service: values.service,
                    message: values.message,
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
                    if (result.error === 'humanCheck') return { message: f.verify };
                    return { message: result.error === 'rateLimited' ? f.rateLimited : f.failure };
                }
                track('quote_requested', { ...(values.service ? { service_id: values.service } : {}), lang });
            }}
            labels={{
                name: f.name,
                mobile: f.mobile,
                email: f.email,
                company: q.company,
                service: q.service,
                servicePlaceholder: f.servicePlaceholder,
                message: q.message,
                consentName: f.consentName,
                consent: <ConsentText lang={lang} labels={f} />,
                submit: q.submit,
                required: f.required,
                invalidMobile: f.invalidMobile,
                invalidEmail: f.invalidEmail,
                summaryTitle: f.summaryTitle,
                success: q.success,
                failure: f.failure,
                verify: f.verify,
                tooLong: f.tooLong,
            }}
        />
    );
}
