import { getLabels, type Lang } from '@/src/lib/i18n/dictionaries';

/** What every form Server Action returns. Never carries API internals, only a field map and a localized message key. */
export interface FormResult {
    ok: boolean;
    /** Field name → message from the API (already in the visitor's language). */
    fieldErrors?: Record<string, string>;
    /** `rateLimited`, `humanCheck`, `closed`, `invalid`, and `generic` map to dictionary labels; the API's own message is never shown. */
    error?: 'rateLimited' | 'generic' | 'invalid' | 'closed' | 'humanCheck';
}

export interface FormActionState<V extends Record<string, string | boolean> = Record<string, string | boolean>> extends FormResult {
    submitted?: boolean;
    values?: V;
    startedAt?: number;
}

export const okResult: FormResult = { ok: true };

export function mapActionFieldErrors(
    rawErrors: Record<string, string>,
    lang: Lang,
    fieldMap: Record<string, string> = {},
    rawCodes: Record<string, string> = {},
): Record<string, string> {
    const labels = getLabels(lang);
    const cf = labels.contactForm;
    const cr = labels.careers;
    const mapped: Record<string, string> = {};

    for (const key of Object.keys(rawErrors)) {
        const formField = fieldMap[key] ?? key;
        const code = rawCodes[key];

        if (code === 'too_big') {
            mapped[formField] = formField === 'cv' ? cr.tooLarge : cf.tooLong;
        } else if (code === 'too_small') {
            mapped[formField] = formField === 'message' ? cf.shortMessage : cf.required;
        } else if (code === 'invalid_format' || code === 'invalid_string') {
            if (formField === 'mobile') mapped[formField] = cf.invalidMobile;
            else if (formField === 'email') mapped[formField] = cf.invalidEmail;
            else if (formField === 'linkedin') mapped[formField] = cr.invalidLinkedin;
            else if (formField === 'cv') mapped[formField] = cr.wrongType;
            else mapped[formField] = cf.required;
        } else if (formField === 'mobile') {
            mapped[formField] = cf.invalidMobile;
        } else if (formField === 'email') {
            mapped[formField] = cf.invalidEmail;
        } else if (formField === 'linkedin') {
            mapped[formField] = cr.invalidLinkedin;
        } else if (formField === 'cv') {
            mapped[formField] = cr.wrongType;
        } else {
            mapped[formField] = cf.required;
        }
    }
    return mapped;
}

export function mapZodFieldErrors(
    issues: ReadonlyArray<{ path: PropertyKey[]; code: string; message: string }>,
    lang: Lang,
    fieldMap: Record<string, string> = {},
): Record<string, string> {
    const rawErrors: Record<string, string> = {};
    const rawCodes: Record<string, string> = {};
    for (const issue of issues) {
        const key = String(issue.path[0] ?? 'form');
        if (!(key in rawErrors)) {
            rawErrors[key] = issue.message;
            rawCodes[key] = issue.code;
        }
    }
    return mapActionFieldErrors(rawErrors, lang, fieldMap, rawCodes);
}

/** Map an `apiPost` outcome to a `FormResult` (400/422 → field errors, 429 → rate limited, anything else → generic). */
export function toFormResult(
    res: { ok: boolean; status: number; fieldErrors: Record<string, string>; fieldCodes?: Record<string, string> },
    ctx?: { lang?: Lang; fieldMap?: Record<string, string> },
): FormResult {
    if (res.ok) return okResult;
    if (res.status === 429) return { ok: false, error: 'rateLimited' };
    if (res.status === 422 || res.status === 400) {
        const fieldErrors = ctx?.lang
            ? mapActionFieldErrors(res.fieldErrors, ctx.lang, ctx.fieldMap ?? {}, res.fieldCodes ?? {})
            : res.fieldErrors;
        return { ok: false, error: 'invalid', fieldErrors };
    }
    if (res.status === 403) return { ok: false, error: 'humanCheck' };
    if (res.status === 410) return { ok: false, error: 'closed' };
    return { ok: false, error: 'generic' };
}
