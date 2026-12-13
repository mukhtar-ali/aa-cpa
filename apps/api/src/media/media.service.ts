import { BadRequestException, ConflictException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import {
    MediaAltUpdateSchema,
    type MediaAltUpdateResultModel,
    type MediaAssetModel,
    type MediaPageModel,
    type MediaQueryModel,
    type MediaUsageModel,
} from '@repo/shared';
import { diffAllowed } from '@/audit/audit-redaction';
import { AuditService } from '@/audit/audit.service';
import { formatZodErrors } from '@/common/pipes/zod-validation.pipe';
import { tagsForAdminWrite } from '@/outbox/admin-write-tags';
import { enqueueRevalidate } from '@/outbox/revalidate';
import { PrismaService } from '@/prisma/prisma.service';
import { ResourceService } from '@/resource/resource.service';
import { firstAlt, imageKeyOf } from './media-library';
import { CONTENT_SOURCES, followsLibrary, keepsOwnAlt, scanContent, type ImageReference } from './media-scanner';

export const MEDIA_PAGE_SIZE = 40;

/** Where a write to each kind of content goes, which is what decides the website pages to refresh. */
const WRITE_PATHS: Record<string, string> = {
    service: 'services',
    sector: 'sectors',
    article: 'news',
    article_category: 'article-categories',
    author: 'authors',
    job: 'jobs',
    job_department: 'job-departments',
    office: 'offices',
    testimonial: 'testimonials',
    client_logo: 'client-logos',
    credential: 'credentials',
    faq: 'faqs',
};

const usage = (reference: ImageReference, alt: { ar: string; en: string }): MediaUsageModel => ({
    entityType: reference.entityType,
    entityId: reference.entityId,
    label: reference.label,
    fieldPath: reference.path.join('.'),
    altOverridden: keepsOwnAlt(reference.alt, alt),
});

@Injectable()
export class MediaService {
    private readonly logger = new Logger(MediaService.name);

    constructor(
        private readonly prisma: PrismaService,
        private readonly resource: ResourceService,
        private readonly audit: AuditService,
    ) {}

    /** Newest first. `unused` and the usage of each image come from the content as it is now. */
    async list(query: MediaQueryModel): Promise<MediaPageModel> {
        const references = await this.referencesByKey(this.prisma);
        await this.adoptDescriptions(references);
        const assets = await this.prisma.mediaAsset.findMany({
            where: query.q
                ? { OR: [{ fileName: { contains: query.q } }, { altAr: { contains: query.q } }, { altEn: { contains: query.q } }] }
                : {},
            orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
            include: { uploadedBy: { select: { fullName: true } } },
        });
        const wanted = query.unused === 'true' ? assets.filter((a) => !references.has(a.storageKey)) : assets;
        const start = query.cursor ? wanted.findIndex((a) => a.id === query.cursor) + 1 : 0;
        const page = wanted.slice(start, start + MEDIA_PAGE_SIZE);
        return {
            items: page.map((asset) => this.toModel(asset, references.get(asset.storageKey))),
            nextCursor: start + MEDIA_PAGE_SIZE < wanted.length ? page[page.length - 1].id : null,
            total: wanted.length,
        };
    }

    async get(id: string): Promise<MediaAssetModel> {
        const references = await this.referencesByKey(this.prisma);
        await this.adoptDescriptions(references);
        const asset = await this.prisma.mediaAsset.findUnique({ where: { id }, include: { uploadedBy: { select: { fullName: true } } } });
        if (!asset) throw new NotFoundException('Image not found');
        return this.toModel(asset, references.get(asset.storageKey));
    }

    /**
     * Changes the description and copies it into every place that follows the library's (FR-032). Places with their
     * own text keep it. All in one transaction with the audit event.
     */
    async updateAlt(id: string, rawBody: unknown): Promise<MediaAltUpdateResultModel> {
        const parsed = MediaAltUpdateSchema.safeParse(rawBody);
        if (!parsed.success) {
            throw new BadRequestException({ statusCode: 400, message: 'Validation failed', errors: formatZodErrors(parsed.error.issues) });
        }
        const next = { ar: parsed.data.altAr, en: parsed.data.altEn };

        const { result, changed } = await this.prisma.$transaction(
            async (tx: any) => {
                const before = await this.lock(tx, id);
                const previous = { ar: before.altAr, en: before.altEn };
                const references = (await this.referencesByKey(tx)).get(before.storageKey) ?? [];
                // Only image objects carry a description; a bare address or a picture in rich text has none to change.
                const described = references.filter((r) => r.alt !== undefined);
                const following = described.filter((r) => followsLibrary(r.alt, previous));
                const changed = following.filter((r) => {
                    const alt = r.alt as { ar: string; en: string };
                    return alt.ar !== next.ar || alt.en !== next.en;
                });
                await this.writeAlt(tx, changed, next);

                const updated = await tx.mediaAsset.update({ where: { id }, data: { altAr: next.ar, altEn: next.en } });
                const result = { updated: changed.length, keptOverride: described.length - following.length };
                await this.audit.record(
                    {
                        action: 'media.alt_update',
                        targetType: 'media',
                        targetId: id,
                        targetLabel: before.fileName,
                        changes: diffAllowed('media', { altAr: before.altAr, altEn: before.altEn }, { altAr: updated.altAr, altEn: updated.altEn }),
                        meta: result,
                    },
                    tx,
                );
                return { result, changed };
            },
            { timeout: 30_000 },
        );

        await this.refreshWebsite(changed);
        return result;
    }

    /** Refused while anything uses the image (FR-033). If the file or its audit record fails, the row stays. */
    async remove(id: string): Promise<void> {
        await this.prisma.$transaction(
            async (tx: any) => {
                const asset = await this.lock(tx, id);
                const references = (await this.referencesByKey(tx)).get(asset.storageKey);
                if (references?.length) {
                    throw new ConflictException({
                        statusCode: 409,
                        message: 'This image is in use. Remove it from those places first.',
                        usages: references.map((r) => usage(r, { ar: asset.altAr, en: asset.altEn })),
                    });
                }
                await this.audit.record({ action: 'media.delete', targetType: 'media', targetId: id, targetLabel: asset.fileName }, tx);
                await tx.mediaAsset.delete({ where: { id } });
                await this.resource.deleteStoredFile(asset.url);
            },
            { timeout: 30_000 },
        );
    }

    private async lock(tx: any, id: string) {
        await tx.$queryRaw`SELECT id FROM media_assets WHERE id = ${id} FOR UPDATE`;
        const asset = await tx.mediaAsset.findUnique({ where: { id } });
        if (!asset) throw new NotFoundException('Image not found');
        return asset;
    }

    private async referencesByKey(db: unknown) {
        const byKey = new Map<string, ImageReference[]>();
        for (const reference of await scanContent(db, imageKeyOf(this.resource))) {
            const list = byKey.get(reference.key);
            if (list) list.push(reference);
            else byKey.set(reference.key, [reference]);
        }
        return byKey;
    }

    /** An image uploaded without a description takes the first one an editor writes for it. */
    private async adoptDescriptions(references: Map<string, ImageReference[]>) {
        const blank = await this.prisma.mediaAsset.findMany({ where: { altAr: '', altEn: '' }, select: { id: true, storageKey: true } });
        for (const asset of blank) {
            const alt = firstAlt(references.get(asset.storageKey) ?? []);
            if (alt) {
                await this.prisma.mediaAsset.update({ where: { id: asset.id }, data: { altAr: alt.ar.slice(0, 255), altEn: alt.en.slice(0, 255) } });
            }
        }
    }

    private async writeAlt(tx: any, references: ImageReference[], alt: { ar: string; en: string }) {
        const byRow = new Map<string, ImageReference[]>();
        for (const reference of references) {
            const row = `${reference.entityType}:${reference.entityId}`;
            byRow.set(row, [...(byRow.get(row) ?? []), reference]);
        }
        for (const list of byRow.values()) {
            const { entityType, entityId } = list[0];
            const model = CONTENT_SOURCES.find((source) => source.entityType === entityType)!.model;
            const row = await tx[model].findUnique({ where: { id: entityId } });
            const data: Record<string, unknown> = {};
            for (const { path } of list) {
                const [column, ...inside] = path as [string, ...(string | number)[]];
                data[column] ??= structuredClone(row[column]);
                let target: any = data[column];
                for (const step of inside) target = target[step];
                target.alt = { ...alt };
            }
            await tx[model].update({ where: { id: entityId }, data });
        }
    }

    private async refreshWebsite(changed: ImageReference[]) {
        const tags = new Set<string>();
        for (const { entityType, label } of changed) {
            const found =
                entityType === 'section'
                    ? tagsForAdminWrite(`/api/admin/sections/${label}`)
                    : entityType === 'seo'
                      ? tagsForAdminWrite('/api/seo', { pageKey: label })
                      : tagsForAdminWrite(`/api/admin/${WRITE_PATHS[entityType]}`);
            found.forEach((tag) => tags.add(tag));
        }
        if (tags.size === 0) return;
        // The change is saved: a failure to queue the refresh must not turn it into an error.
        await enqueueRevalidate(this.prisma, [...tags]).catch((err) => this.logger.error({ err }, 'Could not queue the web revalidation'));
    }

    private toModel(asset: any, references: ImageReference[] = []): MediaAssetModel {
        const alt = { ar: asset.altAr, en: asset.altEn };
        return {
            id: asset.id,
            url: asset.url,
            fileName: asset.fileName,
            mimeType: asset.mimeType,
            width: asset.width,
            height: asset.height,
            sizeBytes: asset.sizeBytes,
            altAr: asset.altAr,
            altEn: asset.altEn,
            uploadedByName: asset.uploadedBy?.fullName ?? null,
            createdAt: asset.createdAt.toISOString(),
            usages: references.map((r) => usage(r, alt)),
        };
    }
}
