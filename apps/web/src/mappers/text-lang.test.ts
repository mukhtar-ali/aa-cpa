import { describe, expect, it } from 'vitest';
import { toArticleSummary } from './articles';
import { toJobSummary } from './careers';
import { toServiceSummary } from './services';
import { arabicFallback } from './text-lang';

describe('Arabic fallback marking', () => {
    it('marks fallback content on English pages only', () => {
        expect(arabicFallback({ isFallback: true }, 'en')).toEqual({ textLang: 'ar' });
        expect(arabicFallback({ isFallback: true }, 'ar')).toEqual({});
        expect(arabicFallback({}, 'en')).toEqual({});
    });

    it('carries the mark on article, service and job cards', () => {
        const item = { id: '1', slug: 's', title: 'ع', isFallback: true };
        expect(toArticleSummary({ ...item, category: 'c', date: '2026-01-01', href: '/articles/s', image: undefined as never }, 'en').textLang).toBe('ar');
        expect(toServiceSummary({ ...item, summary: 'م' }, 'en', 'More').textLang).toBe('ar');
        expect(toJobSummary({ ...item, department: 'd', city: 'c', contract: 'k', experience: '' }, 'en').textLang).toBe('ar');
    });
});
