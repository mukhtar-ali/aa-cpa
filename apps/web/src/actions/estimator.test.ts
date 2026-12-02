import { describe, expect, it, vi } from 'vitest';
import { getLabels } from '@/src/lib/i18n/dictionaries';
import { estimateCore, requestQuoteCore, requestQuoteFormCore } from './estimator-core';

const post = (over: object) => vi.fn().mockResolvedValue({ ok: true, status: 200, fieldErrors: {}, ...over });
const quote = { name: 'Omar', mobile: '0555346560', email: 'o@x.sa', consent: true, answers: { revenue: 1000 }, range: { min: 25000, max: 35000 }, startedAt: 1 };

describe('estimator actions', () => {
    it('returns the validated range', async () => {
        const p = post({ data: { min: 25000, max: 35000, currency: 'SAR', disclaimer: 'estimate only' } });
        const r = await estimateCore({ revenue: 1 }, { lang: 'en', post: p });
        expect(r).toEqual({ ok: true, range: { min: 25000, max: 35000, currency: 'SAR', disclaimer: 'estimate only' } });
        expect(JSON.parse(p.mock.calls[0][1])).toEqual({ answers: { revenue: 1 } });
    });
    it('treats an unexpected response shape as a generic error', async () => {
        expect((await estimateCore({}, { lang: 'en', post: post({ data: { nope: 1 } }) })).error).toBe('generic');
    });
    it('maps rate limits and thrown errors', async () => {
        expect((await estimateCore({}, { lang: 'en', post: post({ ok: false, status: 429 }) })).error).toBe('rateLimited');
        expect((await estimateCore({}, { lang: 'en', post: vi.fn().mockRejectedValue(new Error('x')) })).error).toBe('generic');
    });
    it('validates and forwards a quote request', async () => {
        const p = post({ status: 201 });
        expect((await requestQuoteCore(quote, { lang: 'ar', clientIp: '9.9.9.9', post: p })).ok).toBe(true);
        expect(JSON.parse(p.mock.calls[0][1])).toMatchObject({ fullName: 'Omar', range: { min: 25000, currency: 'SAR' } });
        const bad = await requestQuoteCore({ ...quote, mobile: '1' }, { lang: 'ar', post: p });
        expect(bad.fieldErrors).toEqual({ mobile: getLabels('ar').contactForm.invalidMobile });
        expect(p).toHaveBeenCalledTimes(1);
    });
    it('maps 400 API field errors (fullName -> name) with issue codes', async () => {
        const en = getLabels('en').contactForm;
        const p = post({
            ok: false,
            status: 400,
            fieldErrors: { fullName: 'Full name is too long' },
            fieldCodes: { fullName: 'too_big' },
        });
        const r = await requestQuoteCore(quote, { lang: 'en', post: p });
        expect(r.ok).toBe(false);
        expect(r.fieldErrors).toEqual({ name: en.tooLong });
    });

    it('reads FormData in requestQuoteFormCore and preserves values, answers and range on error', async () => {
        const p = post({ status: 201 });
        const fd = new FormData();
        fd.set('name', 'Omar');
        fd.set('mobile', '0555346560');
        fd.set('email', 'o@x.sa');
        fd.set('consent', 'true');
        fd.set('startedAt', '1000');
        fd.set('answers', JSON.stringify({ revenue: 12000000 }));
        fd.set('rangeMin', '10000');
        fd.set('rangeMax', '20000');
        fd.set('rangeCurrency', 'SAR');

        const okRes = await requestQuoteFormCore(fd, { lang: 'en', post: p });
        expect(okRes).toEqual({ ok: true, submitted: true });
        expect(JSON.parse(p.mock.calls[0][1])).toMatchObject({ fullName: 'Omar', answers: { revenue: 12000000 }, range: { min: 10000, max: 20000, currency: 'SAR' } });

        fd.set('mobile', 'bad');
        const badRes = await requestQuoteFormCore(fd, { lang: 'ar', post: p });
        expect(badRes.ok).toBe(false);
        expect(badRes.values).toEqual({ name: 'Omar', mobile: 'bad', email: 'o@x.sa', consent: true });
        expect(badRes.range).toEqual({ min: 10000, max: 20000 });
        expect(badRes.answers).toEqual({ revenue: 12000000 });
        expect(badRes.fieldErrors?.mobile).toBe(getLabels('ar').contactForm.invalidMobile);
    });
});
