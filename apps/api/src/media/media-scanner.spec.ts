import { Prisma } from '@prisma/client';
import { collectImages, CONTENT_SOURCES, followsLibrary, keepsOwnAlt, scanContent } from './media-scanner';

const BASE = 'https://files.test/uploads/';
const keyOf = (url: string) => (url.startsWith(BASE) && url.endsWith('.webp') ? url.slice(BASE.length) : undefined);
const url = (name: string) => `${BASE}${name}.webp`;

describe('collectImages', () => {
    it('finds image objects, plain addresses and pictures inside rich text, with where each is', () => {
        const found = collectImages(
            {
                hero: { image: { url: url('a'), width: 10, height: 20, alt: { ar: 'أ', en: 'A' } } },
                gallery: [{ src: url('b'), alt: 'B' }],
                logoUrl: url('c'),
                body: { en: `<p><img src="${url('d')}"><a href='https://else.test/x.webp'>x</a></p>` },
                file: `${BASE}brochure.pdf`,
                when: new Date(),
            },
            keyOf,
        );
        expect(found.map((f) => [f.key, f.path.join('.'), f.alt])).toEqual([
            ['a.webp', 'hero.image', { ar: 'أ', en: 'A' }],
            ['b.webp', 'gallery.0', 'B'],
            ['c.webp', 'logoUrl', undefined],
            ['d.webp', 'body.en', undefined],
        ]);
        expect(found[0]).toMatchObject({ width: 10, height: 20 });
    });

    it('keeps looking inside an image object for further images', () => {
        const found = collectImages({ url: url('a'), poster: url('b') }, keyOf);
        expect(found.map((f) => f.key)).toEqual(['a.webp', 'b.webp']);
    });
});

describe('which places follow the library description', () => {
    const library = { ar: 'أ', en: 'A' };

    it.each([
        ['the same text', { ar: 'أ', en: 'A' }, false],
        ['no text', { ar: '', en: '' }, false],
        ['its own English', { ar: 'أ', en: 'Ours' }, true],
        ['one-language text of its own', 'Ours', true],
    ])('%s', (_name, alt, own) => {
        expect(keepsOwnAlt(alt, library)).toBe(own);
    });

    it('only two-language descriptions are rewritten', () => {
        expect(followsLibrary({ ar: '', en: '' }, library)).toBe(true);
        expect(followsLibrary('A', library)).toBe(false);
        expect(followsLibrary(undefined, library)).toBe(false);
    });
});

describe('scanContent', () => {
    it('reads translations with their parent and leaves deleted content out', async () => {
        const db = Object.fromEntries(CONTENT_SOURCES.map((s) => [s.model, { findMany: jest.fn().mockResolvedValue([]) }]));
        db.news.findMany.mockResolvedValue([
            { id: 'n1', slug: 'x', translations: [{ language: 'en', title: 'Title', body: `<img src="${url('a')}">` }] },
        ]);
        const found = await scanContent(db, keyOf);
        expect(found).toEqual([expect.objectContaining({ entityType: 'article', entityId: 'n1', label: 'Title', path: ['translations', 'en', 'body'] })]);
        for (const model of Object.values(db)) {
            expect(model.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: { isDeleted: false } }));
        }
    });

    // An image mentioned only by a table this list forgets would look unused and could be deleted.
    it('covers every table that can hold an image address', () => {
        const PRIVATE_OR_TECHNICAL = [
            'User', 'Role', 'UserOtp', 'LoginAttempt', 'RefreshToken', 'ServiceSector', 'ArticleSector', 'ArticleService',
            'JobApplication', 'Redirect', 'Contact', 'LeadActivity', 'ConsentRecord', 'EmailOutbox', 'AuditEvent',
            'ErasureLog', 'MonitoringMetric', 'MonitoringError', 'MonitoringEvent', 'MonitoringMetricRollup',
            'MonitoringEventRollup', 'MonitoringErrorRollup', 'PreviewDraft', 'MediaAsset',
            // Old versions may name a deleted picture: restoring one checks that its pictures still exist.
            'ContentRevision',
        ];
        const scanned = CONTENT_SOURCES.flatMap((s) => [
            s.model.charAt(0).toUpperCase() + s.model.slice(1),
            ...('translations' in s ? [s.translations] : []),
        ]);
        const unaccounted = Prisma.dmmf.datamodel.models
            .map((m) => m.name)
            .filter((name) => !scanned.includes(name) && !PRIVATE_OR_TECHNICAL.includes(name));
        expect(unaccounted).toEqual([]);
    });
});
