import { computeOgContentHash } from './og.hash';
import { escapeXml, wrapTitle } from './og.template';
import { KNOWN_PAGE_TITLES, OgService } from './og.service';

describe('OgService & Helpers', () => {
    describe('Hash Stability', () => {
        it('returns identical hash for identical payloads', () => {
            const payload = {
                type: 'page',
                key: 'home',
                lang: 'ar',
                title: 'شركة عبدالرحمن الشبيبشيري للاستشارات المهنية',
                eyebrow: 'بوابة الشركة',
            };

            const hash1 = computeOgContentHash(payload);
            const hash2 = computeOgContentHash({ ...payload });

            expect(hash1).toBe(hash2);
            expect(hash1).toMatch(/^[a-f0-9]{64}$/);
        });

        it('normalizes whitespace and language casing', () => {
            const h1 = computeOgContentHash({
                type: 'service',
                key: 'audit',
                lang: 'ar',
                title: 'خدمات المراجعة',
            });
            const h2 = computeOgContentHash({
                type: 'service ',
                key: ' audit',
                lang: 'AR',
                title: 'خدمات المراجعة ',
            });

            expect(h1).toBe(h2);
        });

        it('changes hash when any content field changes', () => {
            const base = {
                type: 'page',
                key: 'about',
                lang: 'ar',
                title: 'من نحن',
                eyebrow: 'بوابة الشركة',
            };
            const baseHash = computeOgContentHash(base);

            expect(computeOgContentHash({ ...base, key: 'contact' })).not.toBe(baseHash);
            expect(computeOgContentHash({ ...base, lang: 'en' })).not.toBe(baseHash);
            expect(computeOgContentHash({ ...base, title: 'من نحن - نبذة' })).not.toBe(baseHash);
            expect(computeOgContentHash({ ...base, eyebrow: 'خدمات' })).not.toBe(baseHash);
            expect(computeOgContentHash({ ...base, type: 'article' })).not.toBe(baseHash);
        });
    });

    describe('Title Wrapping & XML Escaping', () => {
        it('keeps short titles on a single line', () => {
            const lines = wrapTitle('من نحن', 32, 3);
            expect(lines).toEqual(['من نحن']);
        });

        it('wraps long titles cleanly at word boundaries', () => {
            const longTitle = 'المراجعة والتدقيق المالي الشامل للشركات والمؤسسات التجارية وفق معايير المحاسبة السعودية';
            const lines = wrapTitle(longTitle, 30, 3);

            expect(lines.length).toBeGreaterThan(1);
            expect(lines.length).toBeLessThanOrEqual(3);
            for (const line of lines) {
                expect(line.length).toBeLessThanOrEqual(36);
            }
        });

        it('truncates very long titles with an ellipsis when exceeding maxLines', () => {
            const veryLong =
                'كلمة أولى ثانية ثالثة رابعة خامسة سادسة سابعة ثامنة تاسعة عاشرة حادية عشرة ثانية عشرة ثالثة عشرة رابعة عشرة خامسة عشرة سادسة عشرة سابعة عشرة ثامنة عشرة';
            const lines = wrapTitle(veryLong, 20, 2);

            expect(lines.length).toBe(2);
            expect(lines[1]).toMatch(/…$/);
        });

        it('escapes XML entities in title and text', () => {
            expect(escapeXml('Audit & Advisory <Special> "Top" \'SOCPA\'')).toBe(
                'Audit &amp; Advisory &lt;Special&gt; &quot;Top&quot; &apos;SOCPA&apos;',
            );
        });
    });

    describe('Content Resolution & Fallbacks', () => {
        let ogService: OgService;
        let mockPrisma: any;

        beforeEach(() => {
            mockPrisma = {
                seo: { findUnique: jest.fn().mockResolvedValue(null) },
                service: { findFirst: jest.fn().mockResolvedValue(null) },
                news: { findFirst: jest.fn().mockResolvedValue(null) },
                job: { findFirst: jest.fn().mockResolvedValue(null) },
                sector: { findFirst: jest.fn().mockResolvedValue(null) },
            };
            ogService = new OgService(mockPrisma);
        });

        it('falls back to the home page title for an unknown page key', async () => {
            const res = await ogService.resolveContent('page', 'non-existent-page-key', 'ar');
            expect(res.title).toBe(KNOWN_PAGE_TITLES.home.ar);
            expect(res.eyebrow).toBe('بوابة الشركة');
        });

        it('falls back to the services page title for an unknown service slug', async () => {
            const res = await ogService.resolveContent('service', 'unknown-service-slug', 'ar');
            expect(res.title).toBe(KNOWN_PAGE_TITLES.services.ar);
            expect(res.eyebrow).toBe('بوابة الشركة');
        });

        it('falls back to the articles page title for an unknown article slug', async () => {
            const res = await ogService.resolveContent('article', 'unknown-article-slug', 'en');
            expect(res.title).toBe(KNOWN_PAGE_TITLES.articles.en);
            expect(res.eyebrow).toBe('Firm Portal');
        });

        it('falls back to the careers page title for an unknown job slug', async () => {
            const res = await ogService.resolveContent('job', 'unknown-job-slug', 'ar');
            expect(res.title).toBe(KNOWN_PAGE_TITLES.careers.ar);
            expect(res.eyebrow).toBe('بوابة الشركة');
        });

        it('falls back to the sectors page title for an unknown sector slug', async () => {
            const res = await ogService.resolveContent('sector', 'unknown-sector-slug', 'en');
            expect(res.title).toBe(KNOWN_PAGE_TITLES.sectors.en);
            expect(res.eyebrow).toBe('Firm Portal');
        });

        it('resolves known built-in pages without DB record', async () => {
            const res = await ogService.resolveContent('page', 'about', 'ar');
            expect(res.title).toBe('من نحن');
            expect(res.eyebrow).toBe('بوابة الشركة');
        });

        it('resolves service when found in DB', async () => {
            mockPrisma.service.findFirst.mockResolvedValue({
                id: '1',
                slug: 'audit',
                translations: [{ language: 'ar', title: 'خدمات المراجعة المالية' }],
            });

            const res = await ogService.resolveContent('service', 'audit', 'ar');
            expect(res.title).toBe('خدمات المراجعة المالية');
            expect(res.eyebrow).toBe('خدماتنا');
        });

        it('resolves article with localized JSON category name', async () => {
            mockPrisma.news.findFirst.mockResolvedValue({
                id: 'a-1',
                slug: 'weekly-compliance-reporting',
                category: { name: { ar: 'أخبار الشركة', en: 'Company news' } },
                translations: [
                    { language: 'ar', title: 'أحدث ما نشرناه هذا الأسبوع' },
                    { language: 'en', title: 'This week on compliance' },
                ],
            });

            const ar = await ogService.resolveContent('article', 'weekly-compliance-reporting', 'ar');
            expect(ar).toEqual({ title: 'أحدث ما نشرناه هذا الأسبوع', eyebrow: 'أخبار الشركة' });

            const en = await ogService.resolveContent('article', 'weekly-compliance-reporting', 'en');
            expect(en).toEqual({ title: 'This week on compliance', eyebrow: 'Company news' });
        });

        it('resolves job with localized JSON department name', async () => {
            mockPrisma.job.findFirst.mockResolvedValue({
                id: 'j-1',
                slug: 'senior-auditor',
                department: { name: { ar: 'المراجعة', en: 'Audit' } },
                translations: [
                    { language: 'ar', title: 'مراجع حسابات أول' },
                    { language: 'en', title: 'Senior Auditor' },
                ],
            });

            const ar = await ogService.resolveContent('job', 'senior-auditor', 'ar');
            expect(ar).toEqual({ title: 'مراجع حسابات أول', eyebrow: 'المراجعة' });

            const en = await ogService.resolveContent('job', 'senior-auditor', 'en');
            expect(en).toEqual({ title: 'Senior Auditor', eyebrow: 'Audit' });
        });

        it('resolves sector when found in DB', async () => {
            mockPrisma.sector.findFirst.mockResolvedValue({
                id: 'sec-1',
                slug: 'contracting-construction',
                translations: [
                    { language: 'ar', title: 'المقاولات والإنشاءات' },
                    { language: 'en', title: 'Contracting and construction' },
                ],
            });

            const res = await ogService.resolveContent('sector', 'contracting-construction', 'ar');
            expect(res).toEqual({ title: 'المقاولات والإنشاءات', eyebrow: 'القطاعات' });
        });
    });

    describe('Render and Disk Caching', () => {
        const makeMockPrisma = () => ({
            seo: { findUnique: jest.fn().mockResolvedValue(null) },
            service: {
                findFirst: jest.fn().mockResolvedValue({
                    id: 's-1',
                    slug: 'external-audit',
                    translations: [{ language: 'ar', title: 'المراجعة الخارجية' }],
                }),
            },
            news: {
                findFirst: jest.fn().mockResolvedValue({
                    id: 'a-1',
                    slug: 'weekly-compliance-reporting',
                    category: { name: { ar: 'أخبار الشركة', en: 'Company news' } },
                    translations: [{ language: 'ar', title: 'أحدث ما نشرناه هذا الأسبوع' }],
                }),
            },
            job: {
                findFirst: jest.fn().mockResolvedValue({
                    id: 'j-1',
                    slug: 'senior-auditor',
                    department: { name: { ar: 'المراجعة', en: 'Audit' } },
                    translations: [{ language: 'ar', title: 'مراجع حسابات أول' }],
                }),
            },
            sector: {
                findFirst: jest.fn().mockResolvedValue({
                    id: 'sec-1',
                    slug: 'contracting-construction',
                    translations: [{ language: 'ar', title: 'المقاولات والإنشاءات' }],
                }),
            },
        });

        it('renders a valid PNG buffer and deterministic hash for every type', async () => {
            const ogService = new OgService(makeMockPrisma() as any);

            for (const query of [
                { type: 'page' as const, key: 'home', lang: 'ar' as const },
                { type: 'service' as const, key: 'external-audit', lang: 'ar' as const },
                { type: 'article' as const, key: 'weekly-compliance-reporting', lang: 'ar' as const },
                { type: 'job' as const, key: 'senior-auditor', lang: 'ar' as const },
                { type: 'sector' as const, key: 'contracting-construction', lang: 'ar' as const },
            ]) {
                const result = await ogService.render(query);
                expect(result.buffer).toBeInstanceOf(Buffer);
                // PNG magic bytes: 89 50 4E 47
                expect(result.buffer.subarray(0, 4)).toEqual(Buffer.from([0x89, 0x50, 0x4e, 0x47]));
                expect(result.buffer.length).toBeGreaterThan(1000);
                expect(result.hash).toMatch(/^[a-f0-9]{64}$/);
            }

            // Second render should read from disk cache
            const first = await ogService.render({ type: 'page', key: 'home', lang: 'ar' });
            const second = await ogService.render({ type: 'page', key: 'home', lang: 'ar' });
            expect(second.hash).toBe(first.hash);
            expect(second.buffer.length).toBe(first.buffer.length);
        });

        it('renders a fallback PNG instead of throwing when an item is missing', async () => {
            const mockPrisma = {
                seo: { findUnique: jest.fn().mockResolvedValue(null) },
                service: { findFirst: jest.fn().mockResolvedValue(null) },
                news: { findFirst: jest.fn().mockResolvedValue(null) },
                job: { findFirst: jest.fn().mockResolvedValue(null) },
                sector: { findFirst: jest.fn().mockResolvedValue(null) },
            };
            const ogService = new OgService(mockPrisma as any);

            const result = await ogService.render({
                type: 'article',
                key: 'does-not-exist',
                lang: 'ar',
            });
            expect(result.buffer.subarray(0, 4)).toEqual(Buffer.from([0x89, 0x50, 0x4e, 0x47]));
            expect(result.hash).toMatch(/^[a-f0-9]{64}$/);
        });
    });
});
