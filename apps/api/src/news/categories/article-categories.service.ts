import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { ArticleCategoryForm } from '@repo/shared';
import { PrismaService } from '@/prisma/prisma.service';
import { ContentAuditService } from '@/audit/content-audit.service';
import { duplicateNameConflict, releaseNameFromDeleted } from '@/common/unique-names';

@Injectable()
export class ArticleCategoriesService {
    constructor(
        private readonly prisma: PrismaService,
        private readonly contentAudit: ContentAuditService,
    ) {}

    async list(query?: any) {
        return this.prisma.articleCategory.findMany({
            where: { isDeleted: false },
            orderBy: { order: 'asc' },
        });
    }

    async getById(id: string) {
        const cat = await this.prisma.articleCategory.findUnique({
            where: { id },
        });
        if (!cat || cat.isDeleted) {
            throw new NotFoundException(`Article category not found: ${id}`);
        }
        return cat;
    }

    async create(data: ArticleCategoryForm) {
        if (!data.name || typeof data.name !== 'object') {
            throw new BadRequestException('Category name must be a multi-language object.');
        }

        if (await releaseNameFromDeleted(this.prisma.articleCategory as never, 'slug', data.slug, 120)) {
            throw duplicateNameConflict('slug', `Category slug "${data.slug}" already exists.`);
        }

        return this.contentAudit.create('article_category', (tx) => tx.articleCategory.create({
            data: {
                slug: data.slug,
                name: data.name as any,
                order: data.order ?? 0,
                isCaseStory: data.isCaseStory ?? false,
            },
        }));
    }

    async update(id: string, data: ArticleCategoryForm) {
        const existing = await this.prisma.articleCategory.findUnique({
            where: { id },
        });
        if (!existing || existing.isDeleted) {
            throw new NotFoundException(`Article category not found: ${id}`);
        }

        if (data.slug && data.slug !== existing.slug) {
            if (await releaseNameFromDeleted(this.prisma.articleCategory as never, 'slug', data.slug, 120)) {
                throw duplicateNameConflict('slug', `Category slug "${data.slug}" already exists.`);
            }
        }

        return this.contentAudit.change('article_category', id, (tx) => tx.articleCategory.update({
            where: { id },
            data: {
                slug: data.slug,
                name: data.name as any,
                order: data.order ?? 0,
                isCaseStory: data.isCaseStory ?? false,
            },
        }));
    }

    async delete(id: string) {
        const existing = await this.prisma.articleCategory.findUnique({
            where: { id },
        });
        if (!existing || existing.isDeleted) {
            throw new NotFoundException(`Article category not found: ${id}`);
        }

        const articlesCount = await this.prisma.news.count({
            where: { categoryId: id, isDeleted: false },
        });

        if (articlesCount > 0) {
            throw new ConflictException(`Cannot delete category because it is referenced by ${articlesCount} article(s).`);
        }

        return this.contentAudit.change('article_category', id, (tx) => tx.articleCategory.update({
            where: { id },
            data: { isDeleted: true },
        }));
    }
}
