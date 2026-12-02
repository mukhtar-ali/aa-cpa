'use server';

import { headers } from 'next/headers';
import { clientIpFrom } from '@/src/lib/client-ip';
import { isLang } from '@/src/lib/i18n/dictionaries';
import { estimateCore, requestQuoteCore, requestQuoteFormCore, type EstimateOutcome, type EstimatorQuoteActionState, type QuoteSubmission } from './estimator-core';
import type { FormResult } from './result';

async function clientIp() {
    const h = await headers();
    return clientIpFrom(h);
}

/** Server Actions (contract: `estimate`, `requestQuote`). */
export async function estimate(lang: string, answers: Record<string, string | number>): Promise<EstimateOutcome> {
    if (!isLang(lang)) return { ok: false, error: 'generic' };
    return estimateCore(answers, { lang, clientIp: await clientIp() });
}

export async function requestQuote(lang: string, input: QuoteSubmission): Promise<FormResult> {
    if (!isLang(lang)) return { ok: false, error: 'generic' };
    return requestQuoteCore(input, { lang, clientIp: await clientIp() });
}

/** Native `<form action={...}>` / `useActionState` Server Action for the estimator quote form. */
export async function requestQuoteAction(_prevState: EstimatorQuoteActionState, formData: FormData): Promise<EstimatorQuoteActionState> {
    const lang = formData.get('lang');
    if (typeof lang !== 'string' || !isLang(lang)) return { ok: false, submitted: true, error: 'generic' };
    return requestQuoteFormCore(formData, { lang, clientIp: await clientIp() });
}
