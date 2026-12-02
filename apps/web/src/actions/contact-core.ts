import { ContactRequestSchema, endpoint } from '@repo/shared';
import type { Lang } from '@/src/lib/i18n/dictionaries';
import { apiPost } from '@/src/lib/api/client';
import { mapZodFieldErrors, toFormResult, type FormActionState, type FormResult } from './result';

export interface ContactSubmission {
    name: string;
    mobile: string;
    email: string;
    service?: string;
    message: string;
    consent: boolean;
    website?: string;
    startedAt: number;
    landingPath?: string;
    turnstileToken?: string;
    company?: string;
}

export type ContactFormStateValues = {
    name: string;
    company: string;
    mobile: string;
    email: string;
    service: string;
    message: string;
    consent: boolean;
};

export type ContactActionState = FormActionState<ContactFormStateValues>;

type Post = typeof apiPost;

const str = (data: FormData, key: string) => {
    const val = data.get(key);
    return typeof val === 'string' ? val : '';
};

export function parseContactFormData(data: FormData): ContactSubmission {
    const consentVal = str(data, 'consent');
    const startedRaw = Number(str(data, 'startedAt'));
    const turnstileToken = str(data, 'turnstileToken').trim();
    return {
        name: str(data, 'name'),
        company: str(data, 'company'),
        mobile: str(data, 'mobile'),
        email: str(data, 'email'),
        service: str(data, 'service'),
        message: str(data, 'message'),
        consent: consentVal === 'true' || consentVal === 'on',
        website: str(data, 'website'),
        startedAt: Number.isFinite(startedRaw) ? startedRaw : 0,
        landingPath: str(data, 'landingPath'),
        turnstileToken: turnstileToken || undefined,
    };
}

/** Validate, then forward to `POST /api/contact`. Kept separate from the `'use server'` file so it can be unit-tested. */
export async function submitContactCore(input: ContactSubmission, ctx: { lang: Lang; clientIp?: string; post?: Post }): Promise<FormResult> {
    const parsed = ContactRequestSchema.safeParse({
        fullName: input.name,
        mobile: input.mobile,
        email: input.email,
        serviceId: input.service || undefined,
        message: input.message,
        company: input.company || undefined,
        consent: input.consent,
        website: input.website ?? '',
        startedAt: input.startedAt,
        landingPath: input.landingPath ?? '',
        turnstileToken: input.turnstileToken,
    });
    if (!parsed.success) {
        return {
            ok: false,
            error: 'invalid',
            fieldErrors: mapZodFieldErrors(parsed.error.issues, ctx.lang, { fullName: 'name', serviceId: 'service' }),
        };
    }
    try {
        const res = await (ctx.post ?? apiPost)(endpoint.contact.submit, JSON.stringify(parsed.data), { lang: ctx.lang, clientIp: ctx.clientIp, json: true });
        return toFormResult(res, { lang: ctx.lang, fieldMap: { fullName: 'name', serviceId: 'service' } });
    } catch {
        return { ok: false, error: 'generic' };
    }
}

/** Progressive-enhancement FormData entry point used by `useActionState`. Keeps typed values on error. */
export async function submitContactFormCore(data: FormData, ctx: { lang: Lang; clientIp?: string; post?: Post }): Promise<ContactActionState> {
    const input = parseContactFormData(data);
    const result = await submitContactCore(input, ctx);
    if (result.ok) return { ok: true, submitted: true };
    return {
        ...result,
        submitted: true,
        startedAt: input.startedAt || undefined,
        values: {
            name: input.name,
            company: input.company ?? '',
            mobile: input.mobile,
            email: input.email,
            service: input.service ?? '',
            message: input.message,
            consent: input.consent,
        },
    };
}
