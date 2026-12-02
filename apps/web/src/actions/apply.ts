'use server';

import { headers } from 'next/headers';
import { clientIpFrom } from '@/src/lib/client-ip';
import { isLang } from '@/src/lib/i18n/dictionaries';
import { forwardApplication, submitApplicationFormCore, type ApplyActionState, type ApplyResult } from './apply-core';

/** Job application Server Action (contract: `submitApplication`). FormData: form fields + `resume` file. */
export async function submitApplication(lang: string, slug: string, data: FormData): Promise<ApplyResult> {
    if (!isLang(lang) || !slug) return { ok: false, error: 'generic' };
    const h = await headers();
    const clientIp = clientIpFrom(h);
    return forwardApplication(data, { slug, lang, clientIp });
}

/** Native `<form action={...}>` / `useActionState` Server Action for the job application form (multipart/form-data). */
export async function submitApplicationAction(_prevState: ApplyActionState, formData: FormData): Promise<ApplyActionState> {
    const lang = formData.get('lang');
    const slug = formData.get('slug');
    if (typeof lang !== 'string' || !isLang(lang) || typeof slug !== 'string' || !slug) return { ok: false, submitted: true, error: 'generic' };
    const h = await headers();
    const clientIp = clientIpFrom(h);
    return submitApplicationFormCore(formData, { slug, lang, clientIp });
}
