import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { AuditAction, AuditTargetType } from '@repo/shared';
import { PrismaService } from '@/prisma/prisma.service';
import { currentAuditContext } from './request-context';
import type { AuditChanges } from './audit-redaction';

export interface AuditActor {
    id: string | null;
    name: string;
    kind: 'user' | 'system' | 'anonymous';
}

export interface AuditRecordInput {
    action: AuditAction;
    targetType: AuditTargetType;
    targetId?: string | null;
    targetLabel?: string | null;
    changes?: AuditChanges | null;
    meta?: Record<string, unknown> | null;
    /** Overrides the actor taken from the request (scripts and cron jobs pass `system`). */
    actor?: AuditActor;
}

type Db = Pick<Prisma.TransactionClient, 'auditEvent' | 'user'>;

const LABEL_MAX = 200;

/**
 * Writes audit events (feature 005, FR-001–FR-003). Append-only: there is deliberately no update or delete here; the
 * only delete is the retention job (`audit-prune.cron.ts`). `record` throws when the insert fails, so callers that pass
 * their transaction client roll their change back with it (fail-closed, spec edge case).
 */
@Injectable()
export class AuditService {
    constructor(private readonly prisma: PrismaService) {}

    async record(input: AuditRecordInput, tx?: Prisma.TransactionClient): Promise<void> {
        const db: Db = tx ?? this.prisma;
        const context = currentAuditContext();
        const actor = input.actor ?? (await this.actorFromContext(db));
        await db.auditEvent.create({
            data: {
                actorId: actor.id,
                actorName: actor.name.slice(0, 100),
                actorKind: actor.kind,
                action: input.action,
                targetType: input.targetType,
                targetId: input.targetId ? String(input.targetId).slice(0, 64) : null,
                targetLabel: input.targetLabel ? String(input.targetLabel).slice(0, LABEL_MAX) : null,
                changes: (input.changes ?? undefined) as Prisma.InputJsonValue | undefined,
                meta: (input.meta ?? undefined) as Prisma.InputJsonValue | undefined,
                ipAddress: context?.req?.ip ? String(context.req.ip).slice(0, 45) : null,
                requestId: context?.requestId ?? null,
            },
        });
        if (context) context.audited = true;
    }

    private async actorFromContext(db: Db): Promise<AuditActor> {
        const context = currentAuditContext();
        if (!context?.req) return { id: null, name: 'System', kind: 'system' };
        const user = context.req.user;
        if (!user?.id) return { id: null, name: 'Anonymous', kind: 'anonymous' };
        let name = user.fullName;
        if (!name) {
            // The name is a convenience: a failed lookup never blocks the action, the id still identifies the actor.
            const row = await Promise.resolve()
                .then(() => db.user.findUnique({ where: { id: user.id }, select: { fullName: true } }))
                .catch(() => null);
            name = row?.fullName ?? user.id;
        }
        return { id: user.id, name, kind: 'user' };
    }
}
