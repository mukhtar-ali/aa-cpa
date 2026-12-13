import { describe, expect, it, vi } from 'vitest';
import { getLabels } from '@/src/lib/i18n/dictionaries';
import { submitContactCore, submitContactFormCore, type ContactSubmission } from './contact-core';
import { toFormResult } from './result';

const valid: ContactSubmission = { name: 'Omar', mobile: '0555346560', email: 'o@x.sa', message: 'I need an audit quote please', consent: true, startedAt: 1000 };
const post = (over: object) => vi.fn().mockResolvedValue({ ok: true, status: 201, fieldErrors: {}, ...over });

describe('submitContactCore', () => {
    it('forwards a valid lead with the IP and language, normalizing spaced mobile', async () => {
        const p = post({});
        const r = await submitContactCore({ ...valid, mobile: '055 534 6560', service: 'svc-1', landingPath: '/en/services/audit' }, { lang: 'en', clientIp: '1.2.3.4', post: p });
        expect(r.ok).toBe(true);
        const [path, body, opts] = p.mock.calls[0];
        expect(path).toBe('/api/contact');
        expect(JSON.parse(body)).toMatchObject({ fullName: 'Omar', mobile: '0555346560', serviceId: 'svc-1', landingPath: '/en/services/audit' });
        expect(opts).toMatchObject({ lang: 'en', clientIp: '1.2.3.4', json: true });
    });
    it('rejects bad input locally with localized messages by zod issue code without calling the API', async () => {
        const p = post({});
        const ar = getLabels('ar').contactForm;
        const r = await submitContactCore({ ...valid, name: 'a'.repeat(101), company: 'b'.repeat(151), mobile: '123', message: 'short' }, { lang: 'ar', post: p });
        expect(r.ok).toBe(false);
        expect(r.fieldErrors).toEqual({
            name: ar.tooLong,
            company: ar.tooLong,
            mobile: ar.invalidMobile,
            message: ar.shortMessage,
        });
        expect(p).not.toHaveBeenCalled();

        const en = getLabels('en').contactForm;
        const rLongMsg = await submitContactCore({ ...valid, message: 'c'.repeat(3001) }, { lang: 'en', post: p });
        expect(rLongMsg.fieldErrors).toEqual({ message: en.tooLong });
    });
    it('rejects a filled honeypot', async () => {
        const r = await submitContactCore({ ...valid, website: 'http://spam' }, { lang: 'ar', post: post({}) });
        expect(r.ok).toBe(false);
    });
    it('maps API 400/422 field names and codes to localized form field errors', async () => {
        const ar = getLabels('ar').contactForm;
        const en = getLabels('en').contactForm;
        expect((await submitContactCore(valid, { lang: 'ar', post: post({ ok: false, status: 429 }) })).error).toBe('rateLimited');
        expect(
            (await submitContactCore(valid, { lang: 'ar', post: post({ ok: false, status: 422, fieldErrors: { email: 'bad' } }) })).fieldErrors,
        ).toEqual({ email: ar.invalidEmail });
        expect(
            (
                await submitContactCore(valid, {
                    lang: 'en',
                    post: post({
                        ok: false,
                        status: 400,
                        fieldErrors: { fullName: 'Too big', company: 'Too big', message: 'Too small' },
                        fieldCodes: { fullName: 'too_big', company: 'too_big', message: 'too_small' },
                    }),
                })
            ).fieldErrors,
        ).toEqual({ name: en.tooLong, company: en.tooLong, message: en.shortMessage });
        expect((await submitContactCore(valid, { lang: 'ar', post: vi.fn().mockRejectedValue(new Error('x')) })).error).toBe('generic');
    });
});

describe('toFormResult', () => {
    it('treats 403 as humanCheck, 410 as closed and 500 as generic', () => {
        expect(toFormResult({ ok: false, status: 403, fieldErrors: {} }).error).toBe('humanCheck');
        expect(toFormResult({ ok: false, status: 410, fieldErrors: {} }).error).toBe('closed');
        expect(toFormResult({ ok: false, status: 500, fieldErrors: {} }).error).toBe('generic');
    });
});

describe('submitContactFormCore (FormData)', () => {
    const fd = (fields: Record<string, string>) => {
        const f = new FormData();
        for (const [k, v] of Object.entries(fields)) f.set(k, v);
        return f;
    };

    it('reads FormData fields, forwards a valid submission, and returns ok + submitted', async () => {
        const p = post({});
        const r = await submitContactFormCore(
            fd({ name: 'Omar', company: 'Najd', mobile: '055 534 6560', email: 'o@x.sa', service: 'svc-1', message: 'I need an external audit soon.', consent: 'true', website: '', startedAt: '1000', landingPath: '/en/contact' }),
            { lang: 'en', clientIp: '1.2.3.4', post: p },
        );
        expect(r).toEqual({ ok: true, submitted: true });
        expect(JSON.parse(p.mock.calls[0][1])).toMatchObject({ fullName: 'Omar', company: 'Najd', mobile: '0555346560', serviceId: 'svc-1', landingPath: '/en/contact' });
    });

    it('keeps typed values and returns localized field errors on invalid FormData', async () => {
        const p = post({});
        const r = await submitContactFormCore(
            fd({ name: 'Omar', mobile: 'bad', email: 'nope', message: 'hi', consent: 'on', startedAt: '1234' }),
            { lang: 'ar', post: p },
        );
        expect(r.ok).toBe(false);
        expect(r.submitted).toBe(true);
        expect(r.values).toEqual({ name: 'Omar', company: '', mobile: 'bad', email: 'nope', service: '', message: 'hi', consent: true });
        expect(r.startedAt).toBe(1234);
        expect(r.fieldErrors?.mobile).toBe(getLabels('ar').contactForm.invalidMobile);
        expect(r.fieldErrors?.email).toBe(getLabels('ar').contactForm.invalidEmail);
        expect(p).not.toHaveBeenCalled();
    });

    it('returns humanCheck error and preserves typed values when the API rejects with 403', async () => {
        const r = await submitContactFormCore(
            fd({ name: 'Omar', mobile: '0555346560', email: 'o@x.sa', message: 'I need an external audit soon.', consent: 'true', startedAt: '1000' }),
            { lang: 'en', post: post({ ok: false, status: 403 }) },
        );
        expect(r.ok).toBe(false);
        expect(r.error).toBe('humanCheck');
        expect(r.values?.name).toBe('Omar');
    });
});
