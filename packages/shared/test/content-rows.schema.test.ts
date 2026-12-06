import { describe, expect, it } from 'vitest';
import { TestimonialFormSchema, FaqItemFormSchema, getDefaultJobForm, getDefaultNewsForm, JobFormSchema, JobReorderSchema, NewsFormSchema } from '../src';

// ADM-16: article tags and job benefits are edited as rows.
const ml = (ar: string, en = '') => ({ ar, en });

describe('article tags', () => {
    const parse = (tags: unknown) => NewsFormSchema.safeParse({ ...getDefaultNewsForm(), title: ml('عنوان'), tags });

    it('drops rows left completely empty', () => {
        const parsed = parse([ml('زكاة', 'Zakat'), ml('', '  '), ml('ضريبة')]);
        expect(parsed.success && parsed.data.tags).toEqual([ml('زكاة', 'Zakat'), ml('ضريبة')]);
    });

    it('needs the Arabic text when only English was typed, naming the row', () => {
        const parsed = parse([ml('زكاة'), ml('', 'Tax')]);
        expect(parsed.success).toBe(false);
        expect(!parsed.success && parsed.error.issues[0].path).toEqual(['tags', 1, 'ar']);
    });

    it('no longer carries the removed News/Event tag (002 data-model)', () => {
        const parsed = NewsFormSchema.safeParse({ ...getDefaultNewsForm(), title: ml('عنوان'), tag: 'event' });
        expect(parsed.success && 'tag' in parsed.data).toBe(false);
    });
});

describe('job benefits', () => {
    const benefit = (title: ReturnType<typeof ml>, body = ml('')) => ({ title, body });
    const parse = (benefits: unknown) => JobFormSchema.safeParse({ ...getDefaultJobForm(), title: ml('وظيفة'), departmentId: 'd1', benefits });

    it('drops empty rows and keeps filled ones', () => {
        const parsed = parse([benefit(ml('تأمين', 'Insurance'), ml('نص')), benefit(ml(''))]);
        expect(parsed.success ? parsed.data.benefits : parsed.error.issues).toEqual([benefit(ml('تأمين', 'Insurance'), ml('نص'))]);
    });

    it.each([
        ['an English title only', benefit(ml('', 'Insurance'))],
        ['a text without a title', benefit(ml(''), ml('نص'))],
    ])('needs the Arabic title for %s', (_label, row) => {
        const parsed = parse([row]);
        expect(parsed.success).toBe(false);
        expect(!parsed.success && parsed.error.issues.some((i) => i.path.join('.') === 'benefits.0.title.ar')).toBe(true);
    });
});

// ADM-22: jobs accepted "10-2 Years", a past closing date on a published job, and blank bullets.
describe('job experience, closing date and bullets', () => {
    const parse = (extra: Record<string, unknown>) =>
        JobFormSchema.safeParse({ ...getDefaultJobForm(), title: ml('وظيفة'), departmentId: 'd1', ...extra });
    const day = (offset: number) => new Date(Date.now() + offset * 86_400_000).toISOString();

    it('refuses a maximum below the minimum, on the maximum field', () => {
        const parsed = parse({ experienceMin: 10, experienceMax: 2 });
        expect(parsed.success).toBe(false);
        expect(!parsed.success && parsed.error.issues[0].path).toEqual(['experienceMax']);
    });

    it.each([[2, 10], [3, 3], [null, 5], [4, null]])('accepts %s to %s years', (experienceMin, experienceMax) => {
        expect(parse({ experienceMin, experienceMax }).success).toBe(true);
    });

    it('refuses a negative number of years', () => {
        expect(parse({ experienceMin: -1 }).success).toBe(false);
    });

    it('refuses a past closing date on a published job, but not on a draft', () => {
        const published = parse({ isPublished: true, closesAt: day(-3) });
        expect(published.success).toBe(false);
        expect(!published.success && published.error.issues[0].path).toEqual(['closesAt']);
        expect(parse({ isPublished: false, closesAt: day(-3) }).success).toBe(true);
    });

    it('accepts today, the future, and no date on a published job', () => {
        expect(parse({ isPublished: true, closesAt: day(0) }).success).toBe(true);
        expect(parse({ isPublished: true, closesAt: day(30) }).success).toBe(true);
        expect(parse({ isPublished: true, closesAt: null }).success).toBe(true);
    });

    it('drops blank bullets and needs Arabic text for a bullet written in English only', () => {
        const ok = parse({ responsibilities: [ml('مهمة'), ml('', ' '), ml('أخرى', 'Other')], requirements: [ml('')] });
        expect(ok.success && ok.data.responsibilities).toEqual([ml('مهمة'), ml('أخرى', 'Other')]);
        expect(ok.success && ok.data.requirements).toEqual([]);
        const bad = parse({ requirements: [ml('', 'English only')] });
        expect(bad.success).toBe(false);
        expect(!bad.success && bad.error.issues[0].path).toEqual(['requirements', 0, 'ar']);
    });
});

// ADM-23: a 400-character title reached the database and came back as a 500; a 400-character SEO title was saved.
describe('title and SEO title length', () => {
    const long = (n: number) => 'ن'.repeat(n);

    it.each([
        ['an article', (title: unknown, metaTitle?: unknown) => NewsFormSchema.safeParse({ ...getDefaultNewsForm(), title, ...(metaTitle ? { metaTitle } : {}) })],
        ['a job', (title: unknown, metaTitle?: unknown) => JobFormSchema.safeParse({ ...getDefaultJobForm(), departmentId: 'd1', title, ...(metaTitle ? { metaTitle } : {}) })],
    ])('%s: 255 characters pass, 256 name the title field', (_label, parse) => {
        expect(parse(ml(long(255), long(255))).success).toBe(true);
        const tooLong = parse(ml(long(256)));
        expect(tooLong.success).toBe(false);
        expect(!tooLong.success && tooLong.error.issues[0].path).toEqual(['title', 'ar']);
        const tooLongEn = parse(ml('عنوان', 'x'.repeat(256)));
        expect(!tooLongEn.success && tooLongEn.error.issues[0].path).toEqual(['title', 'en']);
    });

    it('limits the SEO title to 120 characters', () => {
        const parse = (metaTitle: ReturnType<typeof ml>) => NewsFormSchema.safeParse({ ...getDefaultNewsForm(), title: ml('عنوان'), metaTitle });
        expect(parse(ml(long(120), 'x'.repeat(120))).success).toBe(true);
        const bad = parse(ml('', 'x'.repeat(400)));
        expect(bad.success).toBe(false);
        expect(!bad.success && bad.error.issues[0].path).toEqual(['metaTitle', 'en']);
    });
});

// ADM-26: a FAQ set to "One service page" with no service saved and belonged to no page.
describe('FAQ scope', () => {
    const faq = (extra: Record<string, unknown>) =>
        FaqItemFormSchema.safeParse({ question: ml('سؤال'), answer: ml('جواب'), scope: 'global', ...extra });

    it('needs a service when the scope is "service", naming that field', () => {
        for (const serviceId of [undefined, null, '', '  ']) {
            const parsed = faq({ scope: 'service', serviceId });
            expect(parsed.success).toBe(false);
            expect(!parsed.success && parsed.error.issues[0].path).toEqual(['serviceId']);
        }
        const ok = faq({ scope: 'service', serviceId: 's1' });
        expect(ok.success && ok.data.serviceId).toBe('s1');
    });

    it.each(['global', 'contact'])('does not need one for %s, and drops a stale one', (scope) => {
        const parsed = faq({ scope, serviceId: 's1' });
        expect(parsed.success && parsed.data.serviceId).toBeNull();
        expect(faq({ scope }).success).toBe(true);
    });
});

// ADM-39: a rating of 3.5 said "expected int, received number".
describe('testimonial rating messages', () => {
    const rating = (value: unknown) =>
        TestimonialFormSchema.safeParse({ quote: ml('رأي'), name: ml('اسم'), role: ml(''), rating: value });
    const message = (value: unknown) => {
        const parsed = rating(value);
        return parsed.success ? null : parsed.error.issues.find((issue) => issue.path[0] === 'rating')?.message;
    };

    it('says what is wrong in plain words', () => {
        expect(message(3.5)).toBe('Rating must be a whole number from 1 to 5');
        expect(message(0)).toBe('Rating must be at least 1');
        expect(message(6)).toBe('Rating must be at most 5');
        expect(message('x')).toBe('Rating must be a number from 1 to 5');
    });

    it.each([1, 3, 5, null, undefined])('accepts %s', (value) => expect(message(value)).toBeNull());
});

describe('JobReorderSchema (ADM-28)', () => {
    it('accepts each job once with a position', () => {
        expect(JobReorderSchema.safeParse({ items: [{ id: 'a', order: 0 }, { id: 'b', order: 1 }] }).success).toBe(true);
    });

    it('refuses a job twice, a negative or fractional position, and an empty list', () => {
        expect(JobReorderSchema.safeParse({ items: [{ id: 'a', order: 0 }, { id: 'a', order: 1 }] }).success).toBe(false);
        expect(JobReorderSchema.safeParse({ items: [{ id: 'a', order: -1 }] }).success).toBe(false);
        expect(JobReorderSchema.safeParse({ items: [{ id: 'a', order: 1.5 }] }).success).toBe(false);
        expect(JobReorderSchema.safeParse({ items: [] }).success).toBe(false);
    });
});
