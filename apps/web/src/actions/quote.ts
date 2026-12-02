'use server';

import { headers } from 'next/headers';
import { clientIpFrom } from '@/src/lib/client-ip';
import { isLang } from '@/src/lib/i18n/dictionaries';
import { submitQuoteRequestCore, submitQuoteRequestFormCore, type QuoteActionState, type QuoteRequestSubmission } from './quote-core';
import type { FormResult } from './result';

/** "Get a quote" popup Server Action. The visitor's IP goes to the API for its rate limit. */
export async function submitQuoteRequest(lang: string, input: QuoteRequestSubmission): Promise<FormResult> {
    if (!isLang(lang)) return { ok: false, error: 'generic' };
    return submitQuoteRequestCore(input, { lang, clientIp: clientIpFrom(await headers()) });
}

/** Native `<form action={...}>` / `useActionState` Server Action for the quote form. */
export async function submitQuoteRequestAction(_prevState: QuoteActionState, formData: FormData): Promise<QuoteActionState> {
    const lang = formData.get('lang');
    if (typeof lang !== 'string' || !isLang(lang)) return { ok: false, submitted: true, error: 'generic' };
    return submitQuoteRequestFormCore(formData, { lang, clientIp: clientIpFrom(await headers()) });
}
