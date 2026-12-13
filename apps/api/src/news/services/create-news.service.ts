import { BadRequestException, Injectable } from '@nestjs/common';
import { createUniqueSlug, getLangValue, LanguageEnum, NewsFormModel } from '@repo/shared';
import { PrismaService } from '@/prisma/prisma.service';
import { ContentAuditService } from '@/audit/content-audit.service';
import { duplicateNameConflict, firstFreeSlug, releaseNameFromDeleted } from '@/common/unique-names';
import { sanitizeRichText } from '@/common/sanitize-html.util';
import { NewsMapper } from '../helpers/news.mapper';
import { requestedDate } from '@/common/publish-date';

@Injectable()
export class CreateNewsService {
    constructor(
        private prisma: PrismaService,
        private readonly contentAudit: ContentAuditService,
    ) {}

    async execute(data: NewsFormModel) {
        // Enforce Arabic title
        const arTitle = getLangValue(data.title, LanguageEnum.Ar);
        if (!arTitle?.trim()) {
            throw new BadRequestException('Arabic title is required.');
        }

        const englishTitle = getLangValue(data.title, LanguageEnum.En);
        // ADM-19: a slug typed by the admin that is already used is refused on the field (it used to be saved as
        // slug_1, which job validation then rejected). A generated one gets -2, -3 … Names of deleted items are reused.
        const slug = data.slug
            ? await this.claimSlug(data.slug)
            : await firstFreeSlug(this.prisma.news as never, createUniqueSlug(englishTitle || arTitle) || 'article', 300);

        // Ensure category
        let categoryId = data.categoryId;
        if (!categoryId) {
            const firstCategory = await this.prisma.articleCategory.findFirst({
                where: { isDeleted: false },
                orderBy: { order: 'asc' },
            });
            if (firstCategory) {
                categoryId = firstCategory.id;
            } else {
                const defaultCat = await this.prisma.articleCategory.create({
                    data: {
                        slug: 'general',
                        name: { ar: 'عام', en: 'General' },
                        order: 0,
                    },
                });
                categoryId = defaultCat.id;
            }
        }

        const translations = Object.values(LanguageEnum).map((language) => ({
            language: language as any,
            title: getLangValue(data.title, language),
            excerpt: getLangValue(data.excerpt, language) || '',
            body: sanitizeRichText(getLangValue(data.body, language) || ''),
            tocEnabled: data.tocEnabled ?? true,
            metaTitle: getLangValue(data.metaTitle, language) || null,
            metaDescription: getLangValue(data.metaDescription, language) || null,
            keywords: getLangValue(data.keywords, language) || null,
        }));

        const isPublished = data.isPublished ?? false;

        const news = await this.contentAudit.create('article', async (tx) => {
            const created = await tx.news.create({
                data: {
                    slug,
                    coverImage: (data.thumbnail as any) || null,
                    pageImage: (data.pageImage as any) || undefined,
                    categoryId,
                    authorId: data.authorId || null,
                    readingMinutes: data.readingMinutes || null,
                    tags: data.tags || [],
                    isPublished,
                    isFeatured: data.isFeatured ?? false,
                    publishedAt: requestedDate(data.publishedAt) ?? (isPublished ? new Date() : null),
                    ogImage: (data.ogImage as any) || null,
                    noindex: data.noindex ?? false,
                    translations: { create: translations },
                } as any,
            });

            if (data.sectorIds?.length) {
                await tx.articleSector.createMany({
                    data: data.sectorIds.map((sectorId) => ({
                        articleId: created.id,
                        sectorId,
                    })),
                });
            }

            if (data.serviceIds?.length) {
                await tx.articleService.createMany({
                    data: data.serviceIds.map((serviceId) => ({
                        articleId: created.id,
                        serviceId,
                    })),
                });
            }

            return tx.news.findUnique({
                where: { id: created.id },
                include: {
                    translations: true,
                    category: true,
                    author: true,
                    sectors: true,
                    services: true,
                },
            });
        });

        return NewsMapper.toAdmin(news);
    }

    private async claimSlug(slug: string): Promise<string> {
        if (await releaseNameFromDeleted(this.prisma.news as never, 'slug', slug, 300)) {
            throw duplicateNameConflict('slug', `The address "${slug}" is already used by another article`);
        }
        return slug;
    }
}
