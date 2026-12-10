import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { PrismaService } from '@/prisma/prisma.service';
import { AuditService } from './audit.service';

export const AUDIT_RETENTION_YEARS = 5;
const BATCH = 5000;

/**
 * Retention for the audit trail (FR-008, decided 2026-12-10: 5 years). The only code allowed to delete audit rows
 * (`audit-append-only.spec.ts` enforces that). Sign-in attempts follow the same period.
 */
@Injectable()
export class AuditPruneCron {
    private readonly logger = new Logger(AuditPruneCron.name);

    constructor(
        private readonly prisma: PrismaService,
        private readonly audit: AuditService,
    ) {}

    static cutoff(now = new Date()): Date {
        const cutoff = new Date(now);
        cutoff.setFullYear(cutoff.getFullYear() - AUDIT_RETENTION_YEARS);
        return cutoff;
    }

    @Cron(CronExpression.EVERY_DAY_AT_4AM)
    async prune(now = new Date()): Promise<{ events: number; signIns: number }> {
        const cutoff = AuditPruneCron.cutoff(now);
        const events = await this.deleteInBatches(async () => {
            const rows = await this.prisma.auditEvent.findMany({ where: { at: { lt: cutoff } }, select: { id: true }, take: BATCH });
            if (rows.length === 0) return 0;
            const { count } = await this.prisma.auditEvent.deleteMany({ where: { id: { in: rows.map((row) => row.id) } } });
            return count;
        });
        const signIns = await this.deleteInBatches(async () => {
            const rows = await this.prisma.loginAttempt.findMany({ where: { createdAt: { lt: cutoff } }, select: { id: true }, take: BATCH });
            if (rows.length === 0) return 0;
            const { count } = await this.prisma.loginAttempt.deleteMany({ where: { id: { in: rows.map((row) => row.id) } } });
            return count;
        });
        if (events + signIns > 0) {
            await this.audit.record({
                action: 'audit.prune',
                targetType: 'audit',
                meta: { events, signIns, before: cutoff.toISOString() },
                actor: { id: null, name: 'System', kind: 'system' },
            });
            this.logger.log(`Pruned ${events} audit events and ${signIns} sign-in attempts older than ${cutoff.toISOString()}`);
        }
        return { events, signIns };
    }

    private async deleteInBatches(step: () => Promise<number>): Promise<number> {
        let total = 0;
        for (;;) {
            const count = await step();
            total += count;
            if (count < BATCH) return total;
        }
    }
}
