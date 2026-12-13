import { JobApplicationSchema } from '@repo/shared';
import { describe, expect, it, vi } from 'vitest';
import { getLabels } from '@/src/lib/i18n/dictionaries';
import { POST } from '../../app/api/apply-upload/route';
import { forwardApplication, MAX_CV_BYTES, submitApplicationFormCore } from './apply-core';

const pdf = (size = 10, type = 'application/pdf') => new File([new Uint8Array(size)], 'cv.pdf', { type });
const form = (file: File | null, extra: Record<string, string> = {}) => {
    const f = new FormData();
    for (const [k, v] of Object.entries({ fullName: 'Omar', email: 'o@x.sa', mobile: '0555346560', consent: 'true', website: '', startedAt: '1000', ...extra })) f.set(k, v);
    if (file) f.set('resume', file);
    return f;
};
const ok = () => vi.fn().mockResolvedValue({ ok: true, status: 201, fieldErrors: {} });

describe('forwardApplication', () => {
    it('forwards only known fields plus the file to the job apply endpoint', async () => {
        const post = ok();
        const r = await forwardApplication(form(pdf(), { evil: 'x' }), { slug: 'senior-auditor', lang: 'en', clientIp: '1.1.1.1', post });
        expect(r.ok).toBe(true);
        const [path, body, opts] = post.mock.calls[0];
        expect(path).toBe('/api/jobs/senior-auditor/apply');
        expect((body as FormData).get('evil')).toBeNull();
        expect((body as FormData).get('resume')).toBeInstanceOf(File);
        expect(opts).toMatchObject({ lang: 'en', clientIp: '1.1.1.1' });
    });
    it('rejects a missing, oversized or wrong-type file without calling the API', async () => {
        const post = ok();
        expect((await forwardApplication(form(null), { slug: 's', lang: 'en', post })).fileError).toBe('missing');
        expect((await forwardApplication(form(pdf(MAX_CV_BYTES + 1)), { slug: 's', lang: 'en', post })).fileError).toBe('tooLarge');
        expect((await forwardApplication(form(pdf(10, 'image/png')), { slug: 's', lang: 'en', post })).fileError).toBe('wrongType');
        expect(post).not.toHaveBeenCalled();
    });
    it('accepts a Word (DOCX) file, also when the browser sends no media type', async () => {
        for (const type of ['application/vnd.openxmlformats-officedocument.wordprocessingml.document', '']) {
            const r = await forwardApplication(form(new File([new Uint8Array(10)], 'cv.docx', { type })), { slug: 's', lang: 'en', post: ok() });
            expect(r.ok).toBe(true);
        }
        expect((await forwardApplication(form(new File([new Uint8Array(10)], 'cv.doc', { type: 'application/msword' })), { slug: 's', lang: 'en', post: ok() })).fileError).toBe('wrongType');
    });
    it('requires consent and an empty honeypot', async () => {
        const post = ok();
        expect((await forwardApplication(form(pdf(), { consent: 'false' }), { slug: 's', lang: 'en', post })).ok).toBe(false);
        expect((await forwardApplication(form(pdf(), { website: 'spam' }), { slug: 's', lang: 'en', post })).ok).toBe(false);
        expect(post).not.toHaveBeenCalled();
    });
    it('maps a closed job (410) and rate limit (429)', async () => {
        const mk = (status: number) => vi.fn().mockResolvedValue({ ok: false, status, fieldErrors: {} });
        expect((await forwardApplication(form(pdf()), { slug: 's', lang: 'en', post: mk(410) })).error).toBe('closed');
        expect((await forwardApplication(form(pdf()), { slug: 's', lang: 'en', post: mk(429) })).error).toBe('rateLimited');
    });
    it('maps 400 API field errors (fullName -> name, linkedinUrl -> linkedin, motivation -> coverLetter) with localized messages', async () => {
        const en = getLabels('en');
        const post = vi.fn().mockResolvedValue({
            ok: false,
            status: 400,
            fieldErrors: { fullName: 'Too big', linkedinUrl: 'Invalid URL', motivation: 'Too big' },
            fieldCodes: { fullName: 'too_big', linkedinUrl: 'invalid_format', motivation: 'too_big' },
        });
        const r = await forwardApplication(form(pdf()), { slug: 's', lang: 'en', post });
        expect(r.ok).toBe(false);
        expect(r.fieldErrors).toEqual({
            name: en.contactForm.tooLong,
            linkedin: en.careers.invalidLinkedin,
            coverLetter: en.contactForm.tooLong,
        });
    });
    it('maps 413 and 415 from the API to fileError and localized cv field error', async () => {
        const ar = getLabels('ar');
        const mk = (status: number) => vi.fn().mockResolvedValue({ ok: false, status, fieldErrors: {} });
        expect(await forwardApplication(form(pdf()), { slug: 's', lang: 'ar', post: mk(413) })).toMatchObject({
            ok: false,
            fileError: 'tooLarge',
            fieldErrors: { cv: ar.careers.tooLarge },
        });
        expect(await forwardApplication(form(pdf()), { slug: 's', lang: 'ar', post: mk(415) })).toMatchObject({
            ok: false,
            fileError: 'wrongType',
            fieldErrors: { cv: ar.careers.wrongType },
        });
    });

    it('accepts HTML checkbox "on", normalizes LinkedIn without protocol, and preserves typed values in submitApplicationFormCore', async () => {
        const post = ok();
        const good = await submitApplicationFormCore(form(pdf(), { consent: 'on', linkedinUrl: 'linkedin.com/in/omar' }), { slug: 'auditor', lang: 'en', post });
        expect(good).toEqual({ ok: true, submitted: true });
        const forwarded = post.mock.calls[0][1] as FormData;
        expect(forwarded.get('consent')).toBe('true');
        expect(forwarded.get('linkedinUrl')).toBe('https://linkedin.com/in/omar');

        const bad = await submitApplicationFormCore(form(null, { fullName: 'Sara', mobile: '123', email: 'bad', consent: '' }), { slug: 'auditor', lang: 'en', post });
        expect(bad.ok).toBe(false);
        expect(bad.submitted).toBe(true);
        expect(bad.fileError).toBe('missing');
        expect(bad.values).toMatchObject({ name: 'Sara', mobile: '123', email: 'bad', consent: false });
        expect(bad.fieldErrors?.mobile).toBe(getLabels('en').contactForm.invalidMobile);
        expect(bad.fieldErrors?.email).toBe(getLabels('en').contactForm.invalidEmail);
        expect(bad.fieldErrors?.cv).toBe(getLabels('en').contactForm.required);
    });

    it('returns invalid without calling the API when schema parsing fails with no field messages', async () => {
        const post = ok();
        const spy = vi.spyOn(JobApplicationSchema, 'safeParse').mockReturnValueOnce({
            success: false,
            error: { issues: [] } as never,
        });
        try {
            const res = await forwardApplication(form(pdf()), { slug: 's', lang: 'en', post });
            expect(res).toEqual({ ok: false, error: 'invalid', fieldErrors: {} });
            expect(post).not.toHaveBeenCalled();
        } finally {
            spy.mockRestore();
        }
    });
});

describe('POST /api/apply-upload', () => {
    const req = (qs: string, body?: FormData, length = 1000) => new Request(`http://x.test/api/apply-upload${qs}`, { method: 'POST', headers: { 'content-length': String(length) }, body });
    it('refuses an oversized body before parsing it, and one with no length', async () => {
        const big = new Request('http://x.test/api/apply-upload?slug=ok&lang=en', { method: 'POST', headers: { 'content-length': String(MAX_CV_BYTES + 200_000) }, body: 'x' });
        expect((await POST(big)).status).toBe(413);
        const none = new Request('http://x.test/api/apply-upload?slug=ok&lang=en', { method: 'POST', headers: { 'content-length': '0' }, body: 'x' });
        expect((await POST(none)).status).toBe(411);
    });
    it('rejects a bad slug or language', async () => {
        expect((await POST(req('?slug=../x&lang=en', form(pdf())))).status).toBe(400);
        expect((await POST(req('?slug=ok&lang=fr', form(pdf())))).status).toBe(400);
    });
    it('answers 415 for a wrong file type and 413 for a large one', async () => {
        expect((await POST(req('?slug=ok&lang=en', form(pdf(10, 'image/png'))))).status).toBe(415);
        expect((await POST(req('?slug=ok&lang=en', form(pdf(MAX_CV_BYTES + 1)), MAX_CV_BYTES + 1000))).status).toBe(413);
    });
});
