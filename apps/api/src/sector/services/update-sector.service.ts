import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { SectorForm } from '@repo/shared';
import { PrismaService } from '@/prisma/prisma.service';
import { ContentAuditService } from '@/audit/content-audit.service';
import { duplicateNameConflict, releaseNameFromDeleted } from '@/common/unique-names';
import { SectorMapper } from '../sector.mapper';

@Injectable()
export class UpdateSectorService {
    constructor(
        private readonly prisma: PrismaService,
        private readonly contentAudit: ContentAuditService,
    ) {}

    async execute(id: string, data: SectorForm) {
        if (!data.title?.ar?.trim() || !data.summary?.ar?.trim()) {
            throw new BadRequestException('Arabic title and summary are required.');
        }

        const existing = await this.prisma.sector.findUnique({
            where: { id },
            include: { translations: true },
        });

        if (!existing || existing.isDeleted) {
            throw new NotFoundException(`Sector not found: ${id}`);
        }

        return this.contentAudit.change('sector', id, async (tx) => {
            // Slug change detection -> record redirect
            if (data.slug && data.slug !== existing.slug) {
                if (await releaseNameFromDeleted(tx.sector as never, 'slug', data.slug, 120)) {
                    throw duplicateNameConflict('slug', `Sector slug "${data.slug}" is already taken.`);
                }

                const fromPath = `/sectors/${existing.slug}`;
                const toPath = `/sectors/${data.slug}`;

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

            await tx.sector.update({
                where: { id },
                data: {
                    slug: data.slug,
                    icon: data.icon !== undefined ? (data.icon || null) : undefined,
                    featured: data.featured !== undefined ? data.featured : undefined,
                    bandImage: data.bandImage !== undefined ? (data.bandImage || null) : undefined,
                    order: data.order !== undefined ? data.order : undefined,
                    isPublished: data.isPublished !== undefined ? data.isPublished : undefined,
                    publishedAt: data.isPublished
                        ? (existing.publishedAt || (data.publishedAt ? new Date(data.publishedAt) : new Date()))
                        : null,
                },
            });

            // Upsert Arabic translation
            await tx.sectorTranslation.upsert({
                where: {
                    sectorId_language: {
                        sectorId: id,
                        language: 'ar',
                    },
                },
                create: {
                    sectorId: id,
                    language: 'ar',
                    title: data.title.ar,
                    summary: data.summary.ar,
                    bandTitle: data.bandTitle?.ar || null,
                    bandBody: data.bandBody?.ar || null,
                    bandCtaLabel: data.bandCtaLabel?.ar || null,
                },
                update: {
                    title: data.title.ar,
                    summary: data.summary.ar,
                    bandTitle: data.bandTitle?.ar || null,
                    bandBody: data.bandBody?.ar || null,
                    bandCtaLabel: data.bandCtaLabel?.ar || null,
                },
            });

            // Upsert English translation
            if (data.title?.en !== undefined || data.summary?.en !== undefined) {
                await tx.sectorTranslation.upsert({
                    where: {
                        sectorId_language: {
                            sectorId: id,
                            language: 'en',
                        },
                    },
                    create: {
                        sectorId: id,
                        language: 'en',
                        title: data.title?.en || '',
                        summary: data.summary?.en || '',
                        bandTitle: data.bandTitle?.en || null,
                        bandBody: data.bandBody?.en || null,
                        bandCtaLabel: data.bandCtaLabel?.en || null,
                    },
                    update: {
                        title: data.title?.en || '',
                        summary: data.summary?.en || '',
                        bandTitle: data.bandTitle?.en || null,
                        bandBody: data.bandBody?.en || null,
                        bandCtaLabel: data.bandCtaLabel?.en || null,
                    },
                });
            }

            // Sync service associations
            if (data.serviceIds !== undefined) {
                await tx.serviceSector.deleteMany({
                    where: { sectorId: id },
                });
                if (data.serviceIds.length > 0) {
                    await tx.serviceSector.createMany({
                        data: data.serviceIds.map((serviceId) => ({
                            sectorId: id,
                            serviceId,
                        })),
                    });
                }
            }

            const updated = await tx.sector.findUnique({
                where: { id },
                include: {
                    translations: true,
                    services: true,
                },
            });

            return SectorMapper.toAdmin(updated);
        });
    }
}
