import { describe, expect, it, vi } from 'vitest';
import { getLabels } from '@/src/lib/i18n/dictionaries';
import { submitQuoteRequestCore, submitQuoteRequestFormCore, type QuoteRequestSubmission } from './quote-core';

const valid: QuoteRequestSubmission = { name: 'Omar', mobile: '0555346560', email: 'o@x.sa', service: 'svc-1', consent: true, startedAt: 1000 };
const post = (over: object = {}) => vi.fn().mockResolvedValue({ ok: true, status: 201, fieldErrors: {}, ...over });

describe('submitQuoteRequestCore', () => {
    it('forwards the request with the chosen service, the IP and the language', async () => {
        const p = post();
        const r = await submitQuoteRequestCore({ ...valid, mobile: '055 534 6560', company: 'Najd', turnstileToken: 't', landingPath: '/en' }, { lang: 'en', clientIp: '1.2.3.4', post: p });
        expect(r.ok).toBe(true);
        const [path, body, opts] = p.mock.calls[0];
        expect(path).toBe('/api/quote-request');
        expect(JSON.parse(body)).toMatchObject({ fullName: 'Omar', mobile: '0555346560', serviceId: 'svc-1', company: 'Najd', message: '', turnstileToken: 't', landingPath: '/en' });
        expect(opts).toMatchObject({ lang: 'en', clientIp: '1.2.3.4', json: true });
    });
    it('does not call the API without a service or consent and maps field names', async () => {
        const p = post();
        const ar = getLabels('ar').contactForm;
        expect((await submitQuoteRequestCore({ ...valid, service: '' }, { lang: 'ar', post: p })).fieldErrors).toEqual({ service: ar.required });
        expect((await submitQuoteRequestCore({ ...valid, consent: false }, { lang: 'ar', post: p })).ok).toBe(false);
        expect((await submitQuoteRequestCore({ ...valid, name: 'a'.repeat(101), company: 'b'.repeat(151) }, { lang: 'ar', post: p })).fieldErrors).toEqual({
            name: ar.tooLong,
            company: ar.tooLong,
        });
        expect(p).not.toHaveBeenCalled();
    });
    it('maps 400 API field errors (fullName -> name, serviceId -> service) to localized labels', async () => {
        const en = getLabels('en').contactForm;
        const r = await submitQuoteRequestCore(valid, {
            lang: 'en',
            post: post({
                ok: false,
                status: 400,
                fieldErrors: { fullName: 'Too big', serviceId: 'Choose a service' },
                fieldCodes: { fullName: 'too_big', serviceId: 'too_small' },
            }),
        });
        expect(r.ok).toBe(false);
        expect(r.fieldErrors).toEqual({ name: en.tooLong, service: en.required });
    });
    it('maps a rate limit and a network failure', async () => {
        expect((await submitQuoteRequestCore(valid, { lang: 'ar', post: post({ ok: false, status: 429 }) })).error).toBe('rateLimited');
        expect((await submitQuoteRequestCore(valid, { lang: 'ar', post: vi.fn().mockRejectedValue(new Error('x')) })).error).toBe('generic');
    });
});

describe('submitQuoteRequestFormCore (FormData)', () => {
    const fd = (fields: Record<string, string>) => {
        const f = new FormData();
        for (const [k, v] of Object.entries(fields)) f.set(k, v);
        return f;
    };

    it('reads FormData and forwards a valid quote request', async () => {
        const p = post();
        const r = await submitQuoteRequestFormCore(
            fd({ name: 'Omar', mobile: '0555346560', email: 'o@x.sa', service: 'svc-1', company: 'Najd', consent: 'on', startedAt: '1000', landingPath: '/en/services' }),
            { lang: 'en', post: p },
        );
        expect(r).toEqual({ ok: true, submitted: true });
        expect(JSON.parse(p.mock.calls[0][1])).toMatchObject({ fullName: 'Omar', serviceId: 'svc-1', company: 'Najd', landingPath: '/en/services' });
    });

    it('keeps typed values and returns localized field errors on invalid FormData', async () => {
        const p = post();
        const r = await submitQuoteRequestFormCore(fd({ name: 'Omar', mobile: '123', email: 'o@x.sa', service: '', startedAt: '1000' }), { lang: 'en', post: p });
        expect(r.ok).toBe(false);
        expect(r.values?.name).toBe('Omar');
        expect(r.fieldErrors?.service).toBe(getLabels('en').contactForm.required);
        expect(r.fieldErrors?.mobile).toBe(getLabels('en').contactForm.invalidMobile);
        expect(p).not.toHaveBeenCalled();
    });
});
