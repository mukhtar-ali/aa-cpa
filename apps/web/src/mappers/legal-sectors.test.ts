import { describe, expect, it } from 'vitest';
import { isLegalKey, toLegalProps } from './legal';
import { sectorArticlesHref, toSectorsProps } from './sectors';

describe('sectors mapper', () => {
    it('links a sector to its articles only when it has articles, and keeps the slug anchor', () => {
        expect(sectorArticlesHref('en', 'oil-gas')).toBe('/en/articles?sector=oil-gas');
        const p = toSectorsProps(
            {
                hero: { title: 'T' },
                statement: 's',
                indexTitle: 'i',
                indexDescription: 'd',
                items: [
                    { id: '1', slug: 'retail', title: 'Retail', summary: 'x', articleCount: 2 },
                    { id: '2', slug: 'healthcare-pharma', title: 'Healthcare', summary: 'y', articleCount: 0 },
                ],
            },
            'ar',
        );
        expect(p.index.sectors[0]).toMatchObject({ slug: 'retail', href: '/ar/articles?sector=retail' });
        expect(p.index.sectors[1]).toMatchObject({ slug: 'healthcare-pharma' });
        expect(p.index.sectors[1].href).toBeUndefined();
    });
});

describe('legal mapper', () => {
    it('accepts only known legal keys', () => {
        expect(isLegalKey('privacy')).toBe(true);
        expect(isLegalKey('cookies')).toBe(false);
    });
    it('maps sections to html and the pdf to the download link', () => {
        const p = toLegalProps({ version: '1', updatedAt: '2026-11-18', hero: { title: 'P' }, summary: ['a'], sections: [{ id: 'one', title: 'One', body: '<p>x</p>' }], pdfUrl: '/p.pdf' }, 'en');
        expect(p.document.sections[0].html).toBe('<p>x</p>');
        expect(p.document.downloadHref).toBe('/p.pdf');
    });
});

describe('legal question card', () => {
    it('localises the card button', () => {
        const p = toLegalProps({ version: '1', updatedAt: '2026-11-18', hero: { title: 'P' }, summary: [], sections: [], questionCard: { title: 'Q', body: 'B', action: { label: 'Contact', href: '/contact' } } }, 'en');
        expect(p.questionCard?.action).toEqual({ label: 'Contact', href: '/en/contact' });
    });
});
