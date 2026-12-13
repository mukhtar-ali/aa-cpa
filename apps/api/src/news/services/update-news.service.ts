import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { getLangValue, LanguageEnum, NewsFormModel } from '@repo/shared';
import { PrismaService } from '@/prisma/prisma.service';
import { ContentAuditService } from '@/audit/content-audit.service';
import { duplicateNameConflict, releaseNameFromDeleted } from '@/common/unique-names';
import { sanitizeRichText } from '@/common/sanitize-html.util';
import { publishDateAfterEdit } from '@/common/publish-date';
import { NewsMapper } from '../helpers/news.mapper';

@Injectable()
export class UpdateNewsService {
    constructor(
        private prisma: PrismaService,
        private readonly contentAudit: ContentAuditService,
    ) {}

    async execute(newsId: string, data: NewsFormModel) {
        const existing = await this.prisma.news.findUnique({
            where: { id: newsId },
            include: { translations: true },
        });
        if (!existing || existing.isDeleted) throw new NotFoundException('News article not found');

        // Enforce Arabic title
        const arTitle = getLangValue(data.title, LanguageEnum.Ar);
        if (!arTitle?.trim()) {
            throw new BadRequestException('Arabic title is required.');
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

        const willBePublished = data.isPublished ?? existing.isPublished;

        const news = await this.contentAudit.change('article', newsId, async (tx) => {
            // Check slug redirect
            if (data.slug && data.slug !== existing.slug) {
                if (await releaseNameFromDeleted(tx.news as never, 'slug', data.slug, 300)) {
                    throw duplicateNameConflict('slug', `Slug "${data.slug}" already exists.`);
                }

                if (existing.slug) {
                    const fromPath = `/articles/${existing.slug}`;
                    const toPath = `/articles/${data.slug}`;

                    // Revert case (A to B to A): drop the row at the new path first, or it would become a self-redirect.
                    await tx.redirect.deleteMany({ where: { fromPath: toPath } });

                    await tx.redirect.updateMany({
                        where: { toPath: fromPath },
                        data: { toPath },
                    });

                    await tx.redirect.upsert({
                        where: { fromPath },
                        create: {
                            fromPath,
                            toPath,
                            type: 'permanent',
                            source: 'slug_change',
                        },
                        update: {
                            toPath,
                            type: 'permanent',
                            source: 'slug_change',
                        },
                    });
                }
            }

            await tx.news.update({
                where: { id: newsId },
                data: {
                    slug: data.slug || existing.slug,
                    coverImage: data.thumbnail !== undefined ? (data.thumbnail as any) : undefined,
                    // An empty string, not null, is how a removed picture is stored (as for the cover).
                    pageImage: data.pageImage !== undefined ? ((data.pageImage as any) || '') : undefined,
                    categoryId: data.categoryId || existing.categoryId,
                    authorId: data.authorId !== undefined ? data.authorId : existing.authorId,
                    readingMinutes: data.readingMinutes !== undefined ? data.readingMinutes : existing.readingMinutes,
                    tags: data.tags !== undefined ? data.tags : undefined,
                    isPublished: willBePublished,
                    isFeatured: data.isFeatured !== undefined ? data.isFeatured : existing.isFeatured,
                    publishedAt: publishDateAfterEdit(data.publishedAt, willBePublished, existing),
                    ogImage: data.ogImage !== undefined ? (data.ogImage as any) : undefined,
                    noindex: data.noindex !== undefined ? data.noindex : undefined,
                    translations: {
                        deleteMany: {},
                        create: translations,
                    },
                } as any,
            });

            if (data.sectorIds !== undefined) {
                await tx.articleSector.deleteMany({ where: { articleId: newsId } });
                if (data.sectorIds.length) {
                    await tx.articleSector.createMany({
                        data: data.sectorIds.map((sectorId) => ({
                            articleId: newsId,
                            sectorId,
                        })),
                    });
                }
            }

            if (data.serviceIds !== undefined) {
                await tx.articleService.deleteMany({ where: { articleId: newsId } });
                if (data.serviceIds.length) {
                    await tx.articleService.createMany({
                        data: data.serviceIds.map((serviceId) => ({
                            articleId: newsId,
                            serviceId,
                        })),
                    });
                }
            }

            return tx.news.findUnique({
                where: { id: newsId },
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
}
