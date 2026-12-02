import type { NextFunction, Request, Response } from 'express';
import { langStorage } from './i18n.helper';
import { LangMiddleware, resolveLang } from './lang.middleware';

describe('resolveLang (Arabic-first)', () => {
    it.each([
        // [?lang=, Accept-Language, expected]
        [undefined, undefined, 'ar'],
        [undefined, 'en-US,en;q=0.9', 'en'],
        [undefined, 'ar', 'ar'],
        [undefined, 'ar-EG,ar;q=0.9,en;q=0.8', 'ar'],
        [undefined, 'AR', 'ar'],
        [undefined, '*', 'ar'],
        ['ar', undefined, 'ar'],
        ['ar', 'en', 'ar'], // an explicit query wins over the header
        ['en', 'ar', 'en'],
        ['AR', undefined, 'ar'],
        [' ar ', undefined, 'ar'],
    ])('?lang=%j + Accept-Language %j -> %s', (query, header, expected) => {
        expect(resolveLang(query, header)).toBe(expected);
    });

    it.each([
        ['an unknown language', 'fr'],
        ['an empty value', ''],
        ['a repeated parameter (array)', ['ar', 'en']],
        ['an object', { $ne: 'x' }],
        ['a number', 5],
        ['an injection attempt', 'ar; drop table'],
    ])('ignores %s and falls back to the header or default', (_label, query) => {
        expect(resolveLang(query, 'ar')).toBe('ar');
        expect(resolveLang(query, 'en')).toBe('en');
        expect(resolveLang(query, undefined)).toBe('ar');
    });
});

describe('LangMiddleware', () => {
    function run(query: unknown, acceptLanguage?: string) {
        let seen: string | undefined;
        const req = {
            query: { lang: query },
            headers: { 'accept-language': acceptLanguage },
        } as unknown as Request;
        const next: NextFunction = () => {
            seen = langStorage.getStore();
        };
        new LangMiddleware().use(req, {} as Response, next);
        return { seen, reqLang: req.lang };
    }

    it('sets req.lang and makes the resolved language available via langStorage', () => {
        expect(run('ar')).toEqual({ seen: 'ar', reqLang: 'ar' });
        expect(run(undefined, 'ar')).toEqual({ seen: 'ar', reqLang: 'ar' });
        expect(run(undefined, 'en')).toEqual({ seen: 'en', reqLang: 'en' });
        expect(run('en', 'ar')).toEqual({ seen: 'en', reqLang: 'en' });
        expect(run('en', undefined)).toEqual({ seen: 'en', reqLang: 'en' });
        expect(run('ar', 'en')).toEqual({ seen: 'ar', reqLang: 'ar' });
    });

    it('defaults to Arabic when the request has neither', () => {
        expect(run(undefined)).toEqual({ seen: 'ar', reqLang: 'ar' });
    });

    it('does not throw when the query object is missing', () => {
        let seen: string | undefined;
        const req = { headers: { 'accept-language': 'ar' } } as unknown as Request;
        new LangMiddleware().use(
            req,
            {} as Response,
            () => {
                seen = langStorage.getStore();
            },
        );
        expect(seen).toBe('ar');
        expect(req.lang).toBe('ar');
    });
});
