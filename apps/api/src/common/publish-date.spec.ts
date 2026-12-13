import { BadRequestException } from '@nestjs/common';
import { publishDateAfterEdit, requestedDate } from './publish-date';

describe('publish dates', () => {
    const stored = new Date('2026-01-05T00:00:00Z');

    it("takes the editor's date over the stored one, published or not", () => {
        expect(publishDateAfterEdit('2025-09-28', true, { publishedAt: stored })).toEqual(new Date('2025-09-28T00:00:00Z'));
        expect(publishDateAfterEdit('2027-03-01', false, { publishedAt: null })).toEqual(new Date('2027-03-01T00:00:00Z'));
    });

    it('keeps the stored date when none is sent, also when publishing again', () => {
        expect(publishDateAfterEdit(undefined, true, { publishedAt: stored })).toBe(stored);
        expect(publishDateAfterEdit(undefined, false, { publishedAt: stored })).toBe(stored);
    });

    it('replaces a date the editor emptied: now when published, none for a draft', () => {
        const scheduled = new Date(Date.now() + 86_400_000);
        for (const empty of [null, '']) {
            expect(publishDateAfterEdit(empty, true, { publishedAt: scheduled })!.getTime()).toBeLessThanOrEqual(Date.now());
            expect(publishDateAfterEdit(empty, false, { publishedAt: scheduled })).toBeNull();
        }
    });

    it('dates a first publication now and leaves a draft undated', () => {
        expect(publishDateAfterEdit(undefined, true, { publishedAt: null })!.getTime()).toBeGreaterThan(Date.now() - 1000);
        expect(publishDateAfterEdit(undefined, false, { publishedAt: null })).toBeNull();
    });

    it('rejects something that is not a date', () => {
        expect(() => requestedDate('next week')).toThrow(BadRequestException);
    });
});
