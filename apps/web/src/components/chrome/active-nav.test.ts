import { describe, expect, it } from 'vitest';
import type { NavItem } from '@repo/design-system/types';
import { markActiveNav } from './active-nav';

const nav: NavItem[] = [
    { label: 'Home', href: '/en' },
    { label: 'About', href: '/en/about' },
    { label: 'Services', href: '/en/services' },
    { label: 'Sectors', href: '/en/sectors' },
    { label: 'Articles', href: '/en/articles' },
    { label: 'Careers', href: '/en/careers' },
    { label: 'Contact', href: '/en/contact' },
];

describe('markActiveNav', () => {
    it('marks Home only on the exact home route, never on sub-pages', () => {
        const onHome = markActiveNav(nav, '/en', 'en');
        expect(onHome.filter((i) => i.active).map((i) => i.label)).toEqual(['Home']);

        const onAbout = markActiveNav(nav, '/en/about', 'en');
        expect(onAbout.filter((i) => i.active).map((i) => i.label)).toEqual(['About']);
    });

    it('marks parent sections on nested sub-pages (article -> Articles, job -> Careers, service -> Services)', () => {
        expect(markActiveNav(nav, '/en/articles/zakat-guide-2026', 'en').filter((i) => i.active).map((i) => i.label)).toEqual(['Articles']);
        expect(markActiveNav(nav, '/en/careers/senior-auditor', 'en').filter((i) => i.active).map((i) => i.label)).toEqual(['Careers']);
        expect(markActiveNav(nav, '/en/services/external-audit', 'en').filter((i) => i.active).map((i) => i.label)).toEqual(['Services']);
    });

    it('handles Arabic routes, trailing slashes, and query strings without false prefix matches', () => {
        const arNav: NavItem[] = [
            { label: 'الرئيسية', href: '/ar' },
            { label: 'المقالات', href: '/ar/articles' },
            { label: 'الوظائف', href: '/ar/careers' },
        ];
        expect(markActiveNav(arNav, '/ar/', 'ar').filter((i) => i.active).map((i) => i.label)).toEqual(['الرئيسية']);
        expect(markActiveNav(arNav, '/ar/articles?sector=retail', 'ar').filter((i) => i.active).map((i) => i.label)).toEqual(['المقالات']);
        expect(markActiveNav(arNav, '/ar/articles-archive', 'ar').filter((i) => i.active)).toEqual([]);
    });
});
