import { describe, expect, it } from 'vitest';
import { getDefaultJobForm, getDefaultNewsForm, JobFormSchema, NewsFormSchema } from '../src';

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
