import { BadRequestException, Injectable, NotFoundException, OnModuleInit, UnprocessableEntityException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { isRevisionedSection, REVISION_LIMIT, type RevisionDetailModel, type RevisionSummaryModel } from '@repo/shared';
import { currentAuditContext } from '@/audit/request-context';
import { imageKeyOf } from '@/media/media-library';
import { collectImages } from '@/media/media-scanner';
import { PrismaService } from '@/prisma/prisma.service';
import { ResourceService } from '@/resource/resource.service';
import { normalizeSectionData } from '@/section/normalize-section';
import { validateSectionData } from '@/section/section-registry';
import { SectionService, type SectionSave } from '@/section/section.service';

const NEWEST_FIRST: Prisma.ContentRevisionOrderByWithRelationInput[] = [{ createdAt: 'desc' }, { id: 'desc' }];

const summary = (row: { id: string; createdAt: Date; actorName: string | null; restoredFromId: string | null }): RevisionSummaryModel => ({
    id: row.id,
    createdAt: row.createdAt.toISOString(),
    actorName: row.actorName,
    restoredFromId: row.restoredFromId,
});

/** History of the legal pages and the pricing (feature 005, Story 9). */
@Injectable()
export class RevisionsService implements OnModuleInit {
    constructor(
        private readonly prisma: PrismaService,
        private readonly sections: SectionService,
        private readonly resource: ResourceService,
    ) {}

    onModuleInit() {
        this.sections.registerSaveHook((tx, save) => this.snapshot(tx, save));
    }

    /** Runs inside the save's transaction, so content never changes without its version being kept. */
    async snapshot(tx: Prisma.TransactionClient, { type, data, before, ctx }: SectionSave) {
        if (!isRevisionedSection(type)) return;
        // Content saved before history started: keep what is about to be replaced, or the first edit would lose it.
        if (before && !(await tx.contentRevision.findFirst({ where: { entityKey: type }, select: { id: true } }))) {
            await tx.contentRevision.create({
                data: { entityKey: type, data: before.data as Prisma.InputJsonValue, createdAt: before.updatedAt },
            });
        }
        const user = currentAuditContext()?.req?.user;
        await tx.contentRevision.create({
            data: {
                entityKey: type,
                data: data as Prisma.InputJsonValue,
                actorId: user?.id ?? null,
                actorName: user?.fullName?.slice(0, 100) ?? null,
                restoredFromId: ctx.restoredFromId ?? null,
            },
        });
        const old = await tx.contentRevision.findMany({
            where: { entityKey: type },
            orderBy: NEWEST_FIRST,
            skip: REVISION_LIMIT,
            select: { id: true },
        });
        if (old.length) await tx.contentRevision.deleteMany({ where: { id: { in: old.map((row) => row.id) } } });
    }

    async list(entityKey: string): Promise<{ items: RevisionSummaryModel[] }> {
        const rows = await this.prisma.contentRevision.findMany({
            where: { entityKey },
            orderBy: NEWEST_FIRST,
            select: { id: true, createdAt: true, actorName: true, restoredFromId: true },
        });
        return { items: rows.map(summary) };
    }

    async get(entityKey: string, id: string): Promise<RevisionDetailModel> {
        const row = await this.find(entityKey, id);
        return { ...summary(row), data: row.data };
    }

    /**
     * Saves an earlier version as the current content: an ordinary save, so it is checked against today's rules, audited
     * as `revision.restore` and becomes the newest version.
     */
    async restore(entityKey: string, id: string): Promise<{ data: unknown }> {
        const revision = await this.find(entityKey, id);
        let data: unknown;
        try {
            data = validateSectionData(entityKey, normalizeSectionData(entityKey, revision.data));
        } catch (error) {
            if (!(error instanceof BadRequestException)) throw error;
            throw new UnprocessableEntityException({
                ...(error.getResponse() as object),
                statusCode: 422,
                message: 'This version no longer passes the checks, so it cannot be restored',
            });
        }
        await this.assertImagesExist(data);
        await this.sections.updateSection(entityKey, data, { auditAction: 'revision.restore', restoredFromId: id });
        return { data };
    }

    /** A picture used only by old versions can be deleted from the library; restoring one would break the page. */
    private async assertImagesExist(data: unknown) {
        const missing: { field: string; message: string }[] = [];
        for (const image of collectImages(data, imageKeyOf(this.resource))) {
            await this.resource.sizeOfKey(image.key).catch(() => {
                missing.push({ field: image.path.join('.'), message: `This picture has been deleted: ${image.url}` });
            });
        }
        if (missing.length) {
            throw new UnprocessableEntityException({
                statusCode: 422,
                message: 'This version uses a picture that has since been deleted, so it cannot be restored',
                errors: missing,
            });
        }
    }

    private async find(entityKey: string, id: string) {
        const row = await this.prisma.contentRevision.findFirst({ where: { id, entityKey } });
        if (!row) throw new NotFoundException('Version not found');
        return row;
    }
}
