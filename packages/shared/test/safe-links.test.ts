import { describe, expect, it } from 'vitest';
import { OfficeFormSchema, RedirectFormSchema, findUnsafeLinks, isSafeLinkHref } from '../src';

// QA round 2, ADM-25: javascript: was accepted in header links, the office map link and redirect targets.
describe('isSafeLinkHref', () => {
    it.each(['/about', '/', '#quote', '#quote:tax', '?page=2', 'https://example.com/a', 'http://example.com', 'mailto:a@b.sa', 'tel:+966500000000', 'about', '', '  '])(
        'accepts %j',
        (value) => expect(isSafeLinkHref(value)).toBe(true),
    );

    it.each(['javascript:alert(1)', ' JavaScript:alert(1)', 'java\tscript:alert(1)', 'java\nscript:alert(1)', 'data:text/html;base64,AAAA', 'vbscript:x', 'file:///etc/passwd', 'ftp://x.sa'])(
        'refuses %j',
        (value) => expect(isSafeLinkHref(value)).toBe(false),
    );

    it('refuses anything that is not a string', () => {
        expect(isSafeLinkHref(undefined)).toBe(false);
        expect(isSafeLinkHref(5)).toBe(false);
    });
});

describe('findUnsafeLinks', () => {
    it('names every unsafe link by its path, at any depth, and ignores other fields', () => {
        const data = {
            nav: [{ href: '/about' }, { href: 'javascript:alert(1)' }],
            headerCta: { href: 'data:text/html,x' },
            footer: { socials: [{ href: 'https://linkedin.com/x' }], contacts: [{ href: 'tel:+966500000000' }] },
            note: 'javascript:not-a-link-field',
            hero: { ctaLink: 'vbscript:x' },
        };
        expect(findUnsafeLinks(data).sort()).toEqual(['headerCta.href', 'hero.ctaLink', 'nav.1.href']);
    });

    it('finds nothing in safe or empty content', () => {
        expect(findUnsafeLinks({ nav: [{ href: '/a' }], x: null, y: [] })).toEqual([]);
        expect(findUnsafeLinks(null)).toEqual([]);
    });
});

describe('office map link', () => {
    const office = (mapUrl: string | null | undefined) =>
        OfficeFormSchema.safeParse({ city: { ar: 'الرياض', en: 'Riyadh' }, address: { ar: 'ع', en: 'a' }, mapUrl }).success;

    it.each([undefined, null, '', 'https://maps.google.com/?q=Riyadh'])('accepts %j', (mapUrl) => expect(office(mapUrl)).toBe(true));
    it.each(['javascript:alert(1)', 'data:text/html,x', 'maps.google.com/x'])('refuses %j', (mapUrl) => expect(office(mapUrl)).toBe(false));
});

describe('redirect target', () => {
    const target = (toPath: string) => RedirectFormSchema.safeParse({ fromPath: '/old', toPath });

    it.each(['/services', 'services', 'https://example.com/x', '/a:b'])('accepts %j', (toPath) => expect(target(toPath).success).toBe(true));
    it.each(['javascript:alert(1)', ' JAVASCRIPT:alert(1)', 'java\tscript:alert(1)', 'data:text/html,x', 'vbscript:x'])('refuses %j', (toPath) => {
        const parsed = target(toPath);
        expect(parsed.success).toBe(false);
        if (!parsed.success) expect(parsed.error.issues[0].path).toEqual(['toPath']);
    });
});
