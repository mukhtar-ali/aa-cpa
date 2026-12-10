import { BadRequestException, Injectable } from '@nestjs/common';
import { createUniqueSlug, getLangValue, JobFormModel, LanguageEnum } from '@repo/shared';
import { PrismaService } from '@/prisma/prisma.service';
import { ContentAuditService } from '@/audit/content-audit.service';
import { duplicateNameConflict, firstFreeSlug, releaseNameFromDeleted } from '@/common/unique-names';
import { sanitizeRichText } from '@/common/sanitize-html.util';
import { JobMapper } from '../helpers/job.mapper';
import { requestedDate } from '@/common/publish-date';

@Injectable()
export class CreateJobService {
    constructor(
        private prisma: PrismaService,
        private readonly contentAudit: ContentAuditService,
    ) {}

    async execute(data: JobFormModel) {
        const arTitle = getLangValue(data.title, LanguageEnum.Ar);
        if (!arTitle?.trim()) {
            throw new BadRequestException('Arabic job title is required.');
        }

        const englishTitle = getLangValue(data.title, LanguageEnum.En);
        // ADM-19: a slug typed by the admin that is already used is refused on the field (it used to be saved as
        // slug_1, which job validation then rejected). A generated one gets -2, -3 … Names of deleted items are reused.
        const slug = data.slug
            ? await this.claimSlug(data.slug)
            : await firstFreeSlug(this.prisma.job as never, createUniqueSlug(englishTitle || arTitle) || 'job', 300);

        // Ensure department
        let departmentId = (data as any).departmentId;
        if (!departmentId) {
            const firstDept = await this.prisma.jobDepartment.findFirst({
                where: { isDeleted: false },
                orderBy: { order: 'asc' },
            });
            if (firstDept) {
                departmentId = firstDept.id;
            } else {
                const defaultDept = await this.prisma.jobDepartment.create({
                    data: {
                        slug: 'general',
                        name: { ar: 'عام', en: 'General' },
                        order: 0,
                    },
                });
                departmentId = defaultDept.id;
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

        const isPublished = data.isPublished ?? false;

        const job = await this.contentAudit.create('job', (tx) => tx.job.create({
            data: {
                slug,
                departmentId,
                officeId: (data as any).officeId || null,
                employmentType: data.employmentType as any,
                experienceMin: (data as any).experienceMin || null,
                experienceMax: (data as any).experienceMax || null,
                closesAt: (data as any).closesAt ? new Date((data as any).closesAt) : null,
                responsibilities: (data as any).responsibilities || [],
                requirements: (data as any).requirements || [],
                benefits: (data as any).benefits || [],
                order: (data as any).order ?? 0,
                isPublished,
                publishedAt: requestedDate((data as any).publishedAt) ?? (isPublished ? new Date() : null),
                ogImage: (data.ogImage as any) || null,
                noindex: data.noindex ?? false,
                translations: { create: translations },
            } as any,
            include: {
                translations: true,
                department: true,
                office: true,
            },
        }));

        return JobMapper.toAdmin(job);
    }

    private async claimSlug(slug: string): Promise<string> {
        if (await releaseNameFromDeleted(this.prisma.job as never, 'slug', slug, 300)) {
            throw duplicateNameConflict('slug', `The address "${slug}" is already used by another job`);
        }
        return slug;
    }
}
