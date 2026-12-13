import { mergeTranslation, pickTranslation } from './prisma-language.util';
import { ServiceMapper } from '@/service/service.mapper';

// QA round 2, blocker 1: content saved with English left empty showed blank titles and cards on English pages.
describe('English falls back to Arabic field by field', () => {
    const ar = { language: 'ar', title: 'التدقيق الخارجي', summary: 'ملخص', metaTitle: 'عنوان' };
    const enEmpty = { language: 'en', title: '', summary: '   ', metaTitle: null };
    const enPartial = { language: 'en', title: 'External audit', summary: '', metaTitle: null };

    it('an empty English row shows the Arabic text', () => {
        expect(mergeTranslation(enEmpty, ar)).toMatchObject({ language: 'en', title: 'التدقيق الخارجي', summary: 'ملخص', metaTitle: 'عنوان' });
    });

    it('filled English fields win, empty ones fall back', () => {
        expect(pickTranslation([ar, enPartial], 'en')).toMatchObject({ title: 'External audit', summary: 'ملخص' });
    });

    it('Arabic pages are unchanged', () => {
        expect(pickTranslation([ar, enPartial], 'ar')).toMatchObject({ title: 'التدقيق الخارجي' });
    });

    it('a service card on the English site is never blank and is marked as a fallback', () => {
        const card = ServiceMapper.toSummaryWeb({ id: 's1', slug: 'external-audit', translations: [ar, enEmpty] }, 'en');
        expect(card.title).toBe('التدقيق الخارجي');
        expect(card.summary).toBe('ملخص');
        expect(card.isFallback).toBe(true);
    });
});
