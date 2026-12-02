import { describe, expect, it } from 'vitest';
import { LegalPageSectionSchema } from '../src';

// QA round 2, blocker 2: a free-text "Last updated" value was saved and then crashed the legal page in both languages.
const base = {
    version: '1',
    hero: { title: { ar: 'سياسة الخصوصية', en: 'Privacy policy' } },
    summary: [],
    sections: [],
};

describe('LegalPageSectionSchema.updatedAt', () => {
    it.each(['2026-12-02', '', undefined])('accepts %j', (updatedAt) => {
        expect(LegalPageSectionSchema.safeParse({ ...base, updatedAt }).success).toBe(true);
    });

    it.each(['last spring', '2/12/2026', '2026-02-30', '2026-13-01', '٢٠٢٦-١٢-٠٢'])('rejects %j', (updatedAt) => {
        expect(LegalPageSectionSchema.safeParse({ ...base, updatedAt }).success).toBe(false);
    });
});
