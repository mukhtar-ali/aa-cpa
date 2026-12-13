import { endpoint, JobApplicationSchema } from '@repo/shared';
import { apiPost } from '@/src/lib/api/client';
import { getLabels, type Lang } from '@/src/lib/i18n/dictionaries';
import { mapZodFieldErrors, toFormResult, type FormActionState, type FormResult } from './result';

/** Same limits as the API (PDF or DOCX, 5 MB). The API stays the authority and checks the content; this saves a round trip. */
export const MAX_CV_BYTES = 5 * 1024 * 1024;
const ALLOWED_EXTENSIONS = /\.(pdf|docx)$/i;
/** Some browsers send no media type, or a generic one, for Word files. */
const ALLOWED_TYPES = new Set(['', 'application/octet-stream', 'application/pdf', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document']);

const text = (data: FormData, key: string) => (typeof data.get(key) === 'string' ? (data.get(key) as string) : '');

function normalizeLinkedin(raw: string): string {
    const trimmed = raw.trim();
    if (!trimmed) return '';
    return /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
}

export interface ApplyResult extends FormResult {
    /** Which file problem, when that is why it failed. */
    fileError?: 'tooLarge' | 'wrongType' | 'missing';
}

export type ApplyFormStateValues = {
    name: string;
    email: string;
    mobile: string;
    linkedin: string;
    coverLetter: string;
    consent: boolean;
};

export interface ApplyActionState extends FormActionState<ApplyFormStateValues> {
    fileError?: ApplyResult['fileError'];
}

const APPLY_FIELD_MAP = {
    fullName: 'name',
    linkedinUrl: 'linkedin',
    motivation: 'coverLetter',
    resume: 'cv',
};

/**
 * Check the file and form fields, then forward the multipart form to `POST /api/jobs/{slug}/apply`. Used by the Server Action and by the
 * `/api/apply-upload` route handler (upload progress), so both behave the same.
 */
export async function forwardApplication(data: FormData, ctx: { slug: string; lang: Lang; clientIp?: string; post?: typeof apiPost }): Promise<ApplyResult> {
    const labels = getLabels(ctx.lang);
    const file = data.get('resume');
    let fileError: ApplyResult['fileError'];
    if (!(file instanceof File) || file.size === 0) fileError = 'missing';
    else if (file.size > MAX_CV_BYTES) fileError = 'tooLarge';
    else if (!ALLOWED_EXTENSIONS.test(file.name) || !ALLOWED_TYPES.has(file.type)) fileError = 'wrongType';

    const consentVal = text(data, 'consent');
    const consent = consentVal === 'true' || consentVal === 'on';
    const website = text(data, 'website');
    if (website !== '') return { ok: false, error: 'invalid' };

    const startedRaw = Number(text(data, 'startedAt'));
    const linkedinRaw = text(data, 'linkedinUrl');
    const normalizedLinkedin = normalizeLinkedin(linkedinRaw);

    const parsed = JobApplicationSchema.safeParse({
        fullName: text(data, 'fullName'),
        email: text(data, 'email'),
        mobile: text(data, 'mobile'),
        linkedinUrl: normalizedLinkedin,
        motivation: text(data, 'motivation'),
        consent,
        website,
        startedAt: Number.isFinite(startedRaw) ? startedRaw : 0,
        turnstileToken: text(data, 'turnstileToken') || undefined,
    });

    const fieldErrors: Record<string, string> = parsed.success ? {} : mapZodFieldErrors(parsed.error.issues, ctx.lang, APPLY_FIELD_MAP);
    if (!consent) fieldErrors.consent = labels.contactForm.required;
    if (fileError === 'missing') fieldErrors.cv = labels.contactForm.required;
    else if (fileError === 'tooLarge') fieldErrors.cv = labels.careers.tooLarge;
    else if (fileError === 'wrongType') fieldErrors.cv = labels.careers.wrongType;

    if (!parsed.success || fileError || Object.keys(fieldErrors).length > 0 || !(file instanceof File)) {
        return { ok: false, error: 'invalid', ...(fileError ? { fileError } : {}), fieldErrors };
    }

    // Only the fields the API knows; anything else the browser sent is dropped.
    const body = new FormData();
    body.set('fullName', parsed.data.fullName);
    body.set('email', parsed.data.email);
    body.set('mobile', parsed.data.mobile);
    if (parsed.data.linkedinUrl) body.set('linkedinUrl', parsed.data.linkedinUrl);
    if (parsed.data.motivation) body.set('motivation', parsed.data.motivation);
    body.set('consent', 'true');
    body.set('startedAt', String(parsed.data.startedAt));
    const token = text(data, 'turnstileToken');
    if (token !== '') body.set('turnstileToken', token);
    body.set('resume', file);
    try {
        const res = await (ctx.post ?? apiPost)(endpoint.jobs.apply(ctx.slug), body, { lang: ctx.lang, clientIp: ctx.clientIp, timeoutMs: 60000 });
        if (res.status === 413) return { ok: false, error: 'invalid', fileError: 'tooLarge', fieldErrors: { cv: labels.careers.tooLarge } };
        if (res.status === 415) return { ok: false, error: 'invalid', fileError: 'wrongType', fieldErrors: { cv: labels.careers.wrongType } };
        return toFormResult(res, {
            lang: ctx.lang,
            fieldMap: APPLY_FIELD_MAP,
        });
    } catch {
        return { ok: false, error: 'generic' };
    }
}

/** Progressive-enhancement FormData entry point used by `useActionState`. Keeps typed values on error. */
export async function submitApplicationFormCore(data: FormData, ctx: { slug: string; lang: Lang; clientIp?: string; post?: typeof apiPost }): Promise<ApplyActionState> {
    const consentVal = text(data, 'consent');
    const startedRaw = Number(text(data, 'startedAt'));
    const result = await forwardApplication(data, ctx);
    if (result.ok) return { ok: true, submitted: true };
    return {
        ...result,
        submitted: true,
        startedAt: Number.isFinite(startedRaw) && startedRaw > 0 ? startedRaw : undefined,
        values: {
            name: text(data, 'fullName'),
            email: text(data, 'email'),
            mobile: text(data, 'mobile'),
            linkedin: text(data, 'linkedinUrl'),
            coverLetter: text(data, 'motivation'),
            consent: consentVal === 'true' || consentVal === 'on',
        },
    };
}
