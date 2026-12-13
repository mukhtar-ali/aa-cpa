import { endpoint, EstimateResponseSchema, QuoteRequestSchema } from '@repo/shared';
import { apiPost } from '@/src/lib/api/client';
import type { Lang } from '@/src/lib/i18n/dictionaries';
import { mapZodFieldErrors, toFormResult, type FormActionState, type FormResult } from './result';

type Post = typeof apiPost;
type Answers = Record<string, string | number>;

export interface EstimateOutcome {
    ok: boolean;
    range?: { min: number; max: number; currency: string; disclaimer: string };
    error?: FormResult['error'];
}

export async function estimateCore(answers: Answers, ctx: { lang: Lang; clientIp?: string; post?: Post }): Promise<EstimateOutcome> {
    try {
        const res = await (ctx.post ?? apiPost)(endpoint.estimator.estimate, JSON.stringify({ answers }), { lang: ctx.lang, clientIp: ctx.clientIp, json: true });
        if (!res.ok) return { ok: false, error: toFormResult(res).error };
        const parsed = EstimateResponseSchema.safeParse(res.data);
        if (!parsed.success) return { ok: false, error: 'generic' };
        const { min, max, currency, disclaimer } = parsed.data;
        return { ok: true, range: { min, max, currency, disclaimer } };
    } catch {
        return { ok: false, error: 'generic' };
    }
}

export interface QuoteSubmission {
    name: string;
    mobile: string;
    email: string;
    consent: boolean;
    answers: Answers;
    range: { min: number; max: number; currency?: string };
    startedAt: number;
    website?: string;
    landingPath?: string;
    turnstileToken?: string;
}

export type EstimatorQuoteStateValues = {
    name: string;
    mobile: string;
    email: string;
    consent: boolean;
};

export interface EstimatorQuoteActionState extends FormActionState<EstimatorQuoteStateValues> {
    answers?: Answers;
    range?: { min: number; max: number };
}

const str = (data: FormData, key: string) => {
    const val = data.get(key);
    return typeof val === 'string' ? val : '';
};

export function parseEstimatorQuoteFormData(data: FormData): QuoteSubmission {
    const consentVal = str(data, 'consent');
    const startedRaw = Number(str(data, 'startedAt'));
    const turnstileToken = str(data, 'turnstileToken').trim();
    const min = Number(str(data, 'rangeMin'));
    const max = Number(str(data, 'rangeMax'));
    const currency = str(data, 'rangeCurrency') || 'SAR';
    let answers: Answers = {};
    const rawAnswers = str(data, 'answers');
    if (rawAnswers) {
        try {
            const parsed = JSON.parse(rawAnswers) as unknown;
            if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
                const clean: Answers = {};
                for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
                    if (typeof v === 'string' || (typeof v === 'number' && Number.isFinite(v))) clean[k] = v;
                }
                answers = clean;
            }
        } catch {
            answers = {};
        }
    }
    return {
        name: str(data, 'name'),
        mobile: str(data, 'mobile'),
        email: str(data, 'email'),
        consent: consentVal === 'true' || consentVal === 'on',
        answers,
        range: { min: Number.isFinite(min) ? min : 0, max: Number.isFinite(max) ? max : 0, currency },
        startedAt: Number.isFinite(startedRaw) ? startedRaw : 0,
        website: str(data, 'website'),
        landingPath: str(data, 'landingPath'),
        turnstileToken: turnstileToken || undefined,
    };
}

export async function requestQuoteCore(input: QuoteSubmission, ctx: { lang: Lang; clientIp?: string; post?: Post }): Promise<FormResult> {
    const parsed = QuoteRequestSchema.safeParse({
        fullName: input.name,
        mobile: input.mobile,
        email: input.email,
        consent: input.consent,
        website: input.website ?? '',
        startedAt: input.startedAt,
        answers: input.answers,
        range: { min: input.range.min, max: input.range.max, currency: input.range.currency ?? 'SAR' },
        landingPath: input.landingPath ?? '',
        turnstileToken: input.turnstileToken,
    });
    if (!parsed.success) {
        return {
            ok: false,
            error: 'invalid',
            fieldErrors: mapZodFieldErrors(parsed.error.issues, ctx.lang, { fullName: 'name' }),
        };
    }
    try {
        return toFormResult(await (ctx.post ?? apiPost)(endpoint.estimator.quote, JSON.stringify(parsed.data), { lang: ctx.lang, clientIp: ctx.clientIp, json: true }), { lang: ctx.lang, fieldMap: { fullName: 'name' } });
    } catch {
        return { ok: false, error: 'generic' };
    }
}

/** Progressive-enhancement FormData entry point used by `useActionState`. Keeps typed values on error. */
export async function requestQuoteFormCore(data: FormData, ctx: { lang: Lang; clientIp?: string; post?: Post }): Promise<EstimatorQuoteActionState> {
    const input = parseEstimatorQuoteFormData(data);
    const result = await requestQuoteCore(input, ctx);
    if (result.ok) return { ok: true, submitted: true };
    return {
        ...result,
        submitted: true,
        startedAt: input.startedAt || undefined,
        answers: input.answers,
        range: { min: input.range.min, max: input.range.max },
        values: {
            name: input.name,
            mobile: input.mobile,
            email: input.email,
            consent: input.consent,
        },
    };
}
