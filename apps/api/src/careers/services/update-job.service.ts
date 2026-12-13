import { assertMayChangeLive } from '@/audit/live-content';
import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { getLangValue, JobFormModel, LanguageEnum, PermissionEnum } from '@repo/shared';
import { PrismaService } from '@/prisma/prisma.service';
import { ContentAuditService } from '@/audit/content-audit.service';
import { duplicateNameConflict, releaseNameFromDeleted } from '@/common/unique-names';
import { sanitizeRichText } from '@/common/sanitize-html.util';
import { publishDateAfterEdit } from '@/common/publish-date';
import { JobMapper } from '../helpers/job.mapper';

@Injectable()
export class UpdateJobService {
    constructor(
        private prisma: PrismaService,
        private readonly contentAudit: ContentAuditService,
    ) {}

    async execute(jobId: string, data: JobFormModel) {
        const existing = await this.prisma.job.findUnique({
            where: { id: jobId },
            include: { translations: true },
        });
        if (!existing || existing.isDeleted) throw new NotFoundException('Job not found');
        // Checked here because the redirect is written before the audited transaction.
        if (existing.isPublished || data.isPublished) assertMayChangeLive(PermissionEnum.AdminPortalCareersPublish);

        const arTitle = getLangValue(data.title, LanguageEnum.Ar);
        if (!arTitle?.trim()) {
            throw new BadRequestException('Arabic job title is required.');
        }

        // Slug redirect if changed
        if (data.slug && data.slug !== existing.slug) {
            if (await releaseNameFromDeleted(this.prisma.job as never, 'slug', data.slug, 300)) {
                throw duplicateNameConflict('slug', `Slug "${data.slug}" already exists.`);
            }

            if (existing.slug) {
                const fromPath = `/careers/${existing.slug}`;
                const toPath = `/careers/${data.slug}`;

                // Revert case (A to B to A): drop the row at the new path first, or it would become a self-redirect.
                await this.prisma.redirect.deleteMany({ where: { fromPath: toPath } });

                await this.prisma.redirect.updateMany({
                    where: { toPath: fromPath },
                    data: { toPath },
                });

                await this.prisma.redirect.upsert({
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

        const translations = Object.values(LanguageEnum).map((language) => ({
            language: language as any,
            title: getLangValue(data.title, language),
            summary: getLangValue((data as any).summary || (data as any).description, language) || '',
            body: sanitizeRichText(getLangValue(data.body, language) || ''),
            location: getLangValue(data.location, language) || null,
            duration: getLangValue(data.duration, language) || null,
            metaTitle: getLangValue(data.metaTitle, language) || null,
            metaDescription: getLangValue(data.metaDescription, language) || null,
            keywords: getLangValue(data.keywords, language) || null,
        }));

        const willBePublished = data.isPublished ?? existing.isPublished;
        const job = await this.contentAudit.change('job', jobId, (tx) => tx.job.update({
            where: { id: jobId },
            data: {
                slug: data.slug || existing.slug,
                departmentId: (data as any).departmentId || existing.departmentId,
                officeId: (data as any).officeId !== undefined ? (data as any).officeId : existing.officeId,
                employmentType: data.employmentType as any,
                experienceMin: (data as any).experienceMin !== undefined ? (data as any).experienceMin : existing.experienceMin,
                experienceMax: (data as any).experienceMax !== undefined ? (data as any).experienceMax : existing.experienceMax,
                closesAt: (data as any).closesAt !== undefined ? ((data as any).closesAt ? new Date((data as any).closesAt) : null) : existing.closesAt,
                responsibilities: (data as any).responsibilities !== undefined ? (data as any).responsibilities : existing.responsibilities,
                requirements: (data as any).requirements !== undefined ? (data as any).requirements : existing.requirements,
                benefits: (data as any).benefits !== undefined ? (data as any).benefits : existing.benefits,
                order: (data as any).order !== undefined ? (data as any).order : existing.order,
                isPublished: willBePublished,
                publishedAt: publishDateAfterEdit(data.publishedAt, willBePublished, existing),
                ogImage: data.ogImage !== undefined ? (data.ogImage as any) : undefined,
                noindex: data.noindex !== undefined ? data.noindex : undefined,
                translations: {
                    deleteMany: {},
                    create: translations,
                },
            } as any,
            include: {
                translations: true,
                department: true,
                office: true,
            },
        }));

        return JobMapper.toAdmin(job);
    }
}
