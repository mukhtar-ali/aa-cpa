import { BadRequestException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import {
    BulkApplicationUpdateSchema,
    type BulkResultModel,
    canMoveApplicationStatus,
    PermissionEnum,
} from '@repo/shared';
import { diffAllowed } from '@/audit/audit-redaction';
import { AuditService } from '@/audit/audit.service';
import { assertAssignable } from '@/common/assignee';
import { formatZodErrors } from '@/common/pipes/zod-validation.pipe';
import { PrismaService } from '@/prisma/prisma.service';

type ApplicationChange = { status?: string; assignedToId?: string | null; notes?: unknown };

const capitalized = (value: string) => value.charAt(0).toUpperCase() + value.slice(1);

/** Every change of an application's status or assignee goes through here: same rules, same audit event. */
@Injectable()
export class UpdateJobApplicationStatusService {
    private readonly logger = new Logger(UpdateJobApplicationStatusService.name);

    constructor(
        private readonly prisma: PrismaService,
        private readonly audit: AuditService,
    ) {}

    /** Status (allowed moves only, ADM-09) and/or assignee, with one `application.update` event in the same transaction. */
    async execute(id: string, change: ApplicationChange) {
        await assertAssignable(this.prisma.user as never, change.assignedToId, PermissionEnum.AdminPortalApplicationsView);
        return this.apply(id, change);
    }

    /** One status for several applications. Each succeeds or fails on its own (feature 005, FR-029). */
    async bulk(rawBody: unknown): Promise<BulkResultModel> {
        const parsed = BulkApplicationUpdateSchema.safeParse(rawBody);
        if (!parsed.success) {
            throw new BadRequestException({
                statusCode: 400,
                message: 'Validation failed',
                errors: formatZodErrors(parsed.error.issues),
            });
        }
        const { ids, status } = parsed.data;

        const results: BulkResultModel['results'] = [];
        for (const id of ids) {
            try {
                await this.apply(id, { status });
                results.push({ id, ok: true });
            } catch (err) {
                // A move that is not allowed says so; anything else unexpected is only logged.
                const known = err instanceof NotFoundException || err instanceof BadRequestException;
                if (!known) this.logger.error(`Bulk update of application ${id} failed: ${(err as Error).message}`);
                results.push({
                    id,
                    ok: false,
                    error: err instanceof NotFoundException
                        ? 'It no longer exists'
                        : err instanceof BadRequestException
                          ? err.message
                          : 'It could not be updated',
                });
            }
        }

        const updated = results.filter((r) => r.ok).map((r) => r.id);
        await this.audit.record({
            action: 'application.bulk_update',
            targetType: 'application',
            targetId: null,
            meta: { count: updated.length, ids: updated, status },
        });
        return { results };
    }

    private apply(id: string, change: ApplicationChange) {
        return this.prisma.$transaction(async (tx: any) => {
            await tx.$queryRaw`SELECT id FROM job_applications WHERE id = ${id} FOR UPDATE`;
            const before = await tx.jobApplication.findUnique({ where: { id } });
            if (!before) throw new NotFoundException(`Application not found: ${id}`);
            if (change.status && !canMoveApplicationStatus(before.status, change.status)) {
                throw new BadRequestException(
                    `It cannot move from ${capitalized(before.status)} to ${capitalized(change.status)}`,
                );
            }
            // The row is read before the update: some test doubles change it in place.
            const from = { status: before.status, assignedToId: before.assignedToId };

            const updated = await tx.jobApplication.update({
                where: { id },
                data: {
                    ...(change.status ? { status: change.status as any } : {}),
                    ...(change.assignedToId !== undefined ? { assignedToId: change.assignedToId } : {}),
                    ...(change.notes !== undefined ? { notes: change.notes as any } : {}),
                },
            });

            await this.audit.record(
                {
                    action: 'application.update',
                    targetType: 'application',
                    targetId: id,
                    targetLabel: id.slice(0, 8),
                    changes: diffAllowed('application', from, { status: updated.status, assignedToId: updated.assignedToId }),
                },
                tx,
            );
            return updated;
        });
    }
}
