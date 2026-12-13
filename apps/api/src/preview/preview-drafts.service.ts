import { BadRequestException, Injectable, Logger, UnprocessableEntityException } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { Prisma } from '@prisma/client';
import { isPreviewableSection, PREVIEWABLE_SECTIONS, PreviewDraftResponse } from '@repo/shared';
import { PrismaService } from '@/prisma/prisma.service';
import { validateSectionData } from '@/section/section-registry';
import { PreviewService } from './preview.service';

export const PREVIEW_DRAFT_SECONDS = 30 * 60;

/** Stores an editor's unsaved section content and returns a link that shows it on the public page (Story 3). */
@Injectable()
export class PreviewDraftsService {
    private readonly logger = new Logger(PreviewDraftsService.name);

    constructor(
        private readonly prisma: PrismaService,
        private readonly previews: PreviewService,
    ) {}

    async create(sectionType: string, data: unknown, lang: 'ar' | 'en', userId: string): Promise<PreviewDraftResponse> {
        if (!isPreviewableSection(sectionType)) throw new BadRequestException(`'${sectionType}' cannot be previewed`);
        const validated = this.validate(sectionType, data);
        const target = PREVIEWABLE_SECTIONS[sectionType];
        const draft = await this.prisma.previewDraft.create({
            data: {
                sectionType,
                data: validated as Prisma.InputJsonValue,
                createdById: userId,
                expiresAt: new Date(Date.now() + PREVIEW_DRAFT_SECONDS * 1000),
            },
        });
        const { url, expiresAt } = this.previews.issueToken({ kind: 'page', key: target.key, draftId: draft.id }, PREVIEW_DRAFT_SECONDS);
        const path = `/${lang}${await this.landingPath(sectionType, target.path)}`;
        return { url: `${url}&path=${encodeURIComponent(path)}`, expiresAt };
    }

    @Cron(CronExpression.EVERY_HOUR)
    async deleteExpired() {
        const { count } = await this.prisma.previewDraft.deleteMany({ where: { expiresAt: { lte: new Date() } } });
        if (count > 0) this.logger.log(`Deleted ${count} expired preview draft(s)`);
        return count;
    }

    /** The same rules and messages as saving, answered with 422 so the editor can tell a preview from a save. */
    private validate(sectionType: string, data: unknown) {
        try {
            return validateSectionData(sectionType, data);
        } catch (err) {
            if (err instanceof BadRequestException) throw new UnprocessableEntityException(err.getResponse());
            throw err;
        }
    }

    /** The cards shared by every service page are best seen on one of them. */
    private async landingPath(sectionType: string, fallback: string) {
        if (sectionType !== 'service-shared') return fallback;
        const service = await this.prisma.service.findFirst({
            where: { isPublished: true, isDeleted: false },
            orderBy: { order: 'asc' },
            select: { slug: true },
        });
        return service ? `${fallback}/${service.slug}` : fallback;
    }
}
