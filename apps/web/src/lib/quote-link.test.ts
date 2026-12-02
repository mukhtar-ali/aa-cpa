import { describe, expect, it } from 'vitest';
import { localizeHref } from '@/src/mappers/href';
import { quoteRequestOf } from './quote-link';

const origin = 'https://aacpa.sa';

describe('quote links', () => {
    it('turns what an editor types into the quote address', () => {
        expect(localizeHref('ar', '#quote')).toBe('/ar/contact?quote=1');
        expect(localizeHref('en', '#quote:external-audit')).toBe('/en/contact?quote=1&service=external-audit');
        expect(localizeHref('en', '#faq')).toBe('#faq');
        expect(localizeHref('en', '#quotes')).toBe('#quotes');
    });

    it('recognises a quote link in the current language, with its service', () => {
        expect(quoteRequestOf('/ar/contact?quote=1', 'ar', origin)).toEqual({});
        expect(quoteRequestOf(`${origin}/en/contact?quote=1&service=zakat`, 'en', origin)).toEqual({ service: 'zakat' });
        expect(quoteRequestOf('/ar/contact/?quote', 'ar', origin)).toEqual({});
    });

    it('leaves every other link alone', () => {
        for (const href of ['/ar/contact', '/ar/contact?service=zakat', '/en/contact?quote=1', '/ar/services?quote=1', 'https://other.sa/ar/contact?quote=1', 'mailto:a@b.sa', 'http://[']) {
            expect(quoteRequestOf(href, 'ar', origin)).toBeNull();
        }
    });
});
