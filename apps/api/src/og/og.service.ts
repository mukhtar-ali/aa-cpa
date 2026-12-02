import { Injectable, Logger } from '@nestjs/common';
import { promises as fs } from 'node:fs';
import { join, resolve } from 'node:path';
import sharp from 'sharp';
import { OgQueryModel } from '@repo/shared';
import { PrismaService } from '@/prisma/prisma.service';
import { publishedNow } from '@/common/visibility';
import { customEnv } from '@/config/custom-env';
import { computeOgContentHash } from './og.hash';
import { renderOgSvg } from './og.template';
import { findPageSeo } from '@/seo/page-seo';

export const KNOWN_PAGE_TITLES: Record<string, { ar: string; en: string }> = {
    home: {
        ar: 'شركة عبدالرحمن الشبيبشيري للاستشارات المهنية',
        en: 'Abdulrahman Al-Shabibshiri Professional Consulting',
    },
    about: { ar: 'من نحن', en: 'About Us' },
    services: { ar: 'خدماتنا', en: 'Our Services' },
    sectors: { ar: 'القطاعات', en: 'Sectors' },
    articles: { ar: 'المقالات والبحوث', en: 'Articles & Insights' },
    careers: { ar: 'انضم إلى فريقنا', en: 'Careers' },
    contact: { ar: 'تواصل معنا', en: 'Contact Us' },
    privacy: { ar: 'سياسة الخصوصية', en: 'Privacy Policy' },
    terms: { ar: 'الشروط والأحكام', en: 'Terms & Conditions' },
    accessibility: { ar: 'إمكانية الوصول', en: 'Accessibility Statement' },
};

function resolveLocalizedText(value: unknown, lang: 'ar' | 'en'): string | undefined {
    if (typeof value === 'string') {
        const trimmed = value.trim();
        return trimmed || undefined;
    }
    if (value && typeof value === 'object') {
        const record = value as Record<string, unknown>;
        for (const candidate of [record[lang], record.ar, record.en]) {
            if (typeof candidate === 'string' && candidate.trim() !== '') {
                return candidate.trim();
            }
        }
    }
    return undefined;
}

@Injectable()
export class OgService {
    private readonly logger = new Logger(OgService.name);

    constructor(private readonly prisma: PrismaService) {}

    get cacheDir(): string {
        const base =
            customEnv.UPLOADS_DIR && customEnv.UPLOADS_DIR.trim() !== ''
                ? customEnv.UPLOADS_DIR
                : join(process.cwd(), 'storage');
        return join(resolve(base), 'og-cache');
    }

    private async resolvePageContent(
        pageKey: string,
        lang: 'ar' | 'en',
    ): Promise<{ title: string; eyebrow?: string }> {
        const seo = await findPageSeo(this.prisma, pageKey).catch(() => null);
        const content = seo?.content as Record<string, unknown> | undefined;
        const customTitle =
            resolveLocalizedText(content?.ogTitle, lang) ||
            resolveLocalizedText(content?.title, lang);

        const eyebrow = lang === 'ar' ? 'بوابة الشركة' : 'Firm Portal';
        if (customTitle) {
            return { title: customTitle, eyebrow };
        }

        const known = KNOWN_PAGE_TITLES[pageKey] ?? KNOWN_PAGE_TITLES.home;
        return {
            title: known[lang] || known.ar,
            eyebrow,
        };
    }

    async resolveContent(
        type: OgQueryModel['type'],
        key: string,
        lang: 'ar' | 'en',
    ): Promise<{ title: string; eyebrow?: string }> {
        const cleanKey = key.trim();

        if (type === 'page') {
            return this.resolvePageContent(cleanKey, lang);
        }

        if (type === 'service') {
            const service = await this.prisma.service.findFirst({
                where: {
                    slug: cleanKey,
                    isDeleted: false,
                    ...publishedNow(),
                },
                include: {
                    translations: true,
                },
            });

            if (!service) {
                return this.resolvePageContent('services', lang);
            }

            const tr =
                service.translations.find((t) => t.language === lang) ||
                service.translations.find((t) => t.language === 'ar') ||
                service.translations[0];

            const title = tr?.title?.trim() || tr?.heroSubtitle?.trim() || cleanKey;
            return {
                title,
                eyebrow: lang === 'ar' ? 'خدماتنا' : 'Services',
            };
        }

        if (type === 'article') {
            const article = await this.prisma.news.findFirst({
                where: {
                    slug: cleanKey,
                    isDeleted: false,
                    ...publishedNow(),
                },
                include: {
                    translations: true,
                    category: true,
                },
            });

            if (!article) {
                return this.resolvePageContent('articles', lang);
            }

            const tr =
                article.translations.find((t) => t.language === lang) ||
                article.translations.find((t) => t.language === 'ar') ||
                article.translations[0];

            const title = tr?.title?.trim() || cleanKey;
            const categoryName = resolveLocalizedText(article.category?.name, lang);
            return {
                title,
                eyebrow: categoryName || (lang === 'ar' ? 'المقالات والبحوث' : 'Articles & Insights'),
            };
        }

        if (type === 'job') {
            const job = await this.prisma.job.findFirst({
                where: {
                    slug: cleanKey,
                    isDeleted: false,
                    ...publishedNow(),
                },
                include: {
                    translations: true,
                    department: true,
                },
            });

            if (!job) {
                return this.resolvePageContent('careers', lang);
            }

            const tr =
                job.translations.find((t) => t.language === lang) ||
                job.translations.find((t) => t.language === 'ar') ||
                job.translations[0];

            const title = tr?.title?.trim() || cleanKey;
            const deptName = resolveLocalizedText(job.department?.name, lang);
            return {
                title,
                eyebrow: deptName || (lang === 'ar' ? 'فرص العمل' : 'Careers'),
            };
        }

        if (type === 'sector') {
            const sector = await this.prisma.sector.findFirst({
                where: {
                    slug: cleanKey,
                    isDeleted: false,
                    ...publishedNow(),
                },
                include: {
                    translations: true,
                },
            });

            if (!sector) {
                return this.resolvePageContent('sectors', lang);
            }

            const tr =
                sector.translations.find((t) => t.language === lang) ||
                sector.translations.find((t) => t.language === 'ar') ||
                sector.translations[0];

            const title = tr?.title?.trim() || cleanKey;
            return {
                title,
                eyebrow: lang === 'ar' ? 'القطاعات' : 'Sectors',
            };
        }

        return this.resolvePageContent('home', lang);
    }

    async render(query: OgQueryModel): Promise<{ buffer: Buffer; hash: string }> {
        const lang = query.lang === 'en' ? 'en' : 'ar';
        let content: { title: string; eyebrow?: string };
        try {
            content = await this.resolveContent(query.type, query.key, lang);
        } catch (err) {
            this.logger.warn(`Failed to resolve OG content for ${query.type}/${query.key}: ${err}`);
            content = {
                title: KNOWN_PAGE_TITLES.home[lang],
                eyebrow: lang === 'ar' ? 'بوابة الشركة' : 'Firm Portal',
            };
        }
        const { title, eyebrow } = content;

        const hash = computeOgContentHash({
            type: query.type,
            key: query.key,
            lang,
            title,
            eyebrow,
        });

        const dir = this.cacheDir;
        await fs.mkdir(dir, { recursive: true });
        const cachePath = join(dir, `${hash}.png`);

        try {
            const cachedBuffer = await fs.readFile(cachePath);
            return { buffer: cachedBuffer, hash };
        } catch {
            // Not in cache, proceed to render
        }

        const svg = renderOgSvg({ title, eyebrow, lang });
        const buffer = await sharp(Buffer.from(svg))
            .png({ compressionLevel: 8 })
            .toBuffer();

        try {
            await fs.writeFile(cachePath, buffer);
        } catch (err) {
            this.logger.warn(`Failed to write OG image cache file: ${err}`);
        }

        return { buffer, hash };
    }
}
