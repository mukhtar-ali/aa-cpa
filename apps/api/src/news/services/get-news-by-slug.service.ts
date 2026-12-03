import { Injectable, NotFoundException } from '@nestjs/common';
import { publishedNow } from '@/common/visibility';
import { PrismaService } from '@/prisma/prisma.service';
import { NewsMapper } from '../helpers/news.mapper';

const RELATED = 6;

@Injectable()
export class GetNewsBySlugService {
    constructor(private prisma: PrismaService) {}

    /** `isPreview`: a verified preview token for this article (FR-042), so drafts and scheduled articles are shown. */
    async execute(slug: string, webOnly: boolean, lang: string = 'ar', isPreview = false) {
        const where: any = { slug, isDeleted: false };
        if (webOnly && !isPreview) {
            Object.assign(where, publishedNow());
        }

        const news = await this.prisma.news.findFirst({
            where,
            include: {
                translations: true,
                category: true,
                author: true,
                sectors: { include: { sector: { include: { translations: true } } } },
                services: { include: { service: { include: { translations: true } } } },
            },
        });

        if (!news) {
            const redirect = await this.prisma.redirect.findFirst({
                where: {
                    fromPath: `/articles/${slug}`,
                },
            });

            if (redirect) {
                const targetSlug = redirect.toPath.replace(/^\/articles\//, '');
                return { redirectTo: targetSlug };
            }

            throw new NotFoundException(`Article not found: ${slug}`);
        }

        if (!webOnly) {
            return NewsMapper.toAdmin(news);
        }

        // Six related articles (Figma 506:4135 counts "01 / 06"): the same category first, then the newest of the others.
        const find = (where: Record<string, unknown>, take: number) =>
            this.prisma.news.findMany({
                where: { ...publishedNow(), ...where },
                take,
                orderBy: { publishedAt: 'desc' },
                include: {
                    translations: true,
                    category: true,
                    author: true,
                },
            });
        const related = await find({ id: { not: news.id }, categoryId: news.categoryId }, RELATED);
        if (related.length < RELATED) {
            const taken = [news.id, ...related.map((item) => item.id)];
            related.push(...(await find({ id: { notIn: taken } }, RELATED - related.length)));
        }

        return NewsMapper.toDetailWeb(news, lang, related);
    }
}
