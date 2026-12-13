import {
    BadRequestException,
    InternalServerErrorException,
    Injectable,
    Logger,
} from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { PrismaService } from '@/prisma/prisma.service';
import { AuditService } from '@/audit/audit.service';
import { ResourceService } from '@/resource/resource.service';
import { ConsentService } from './consent.service';
import { legacyApplicationAckIds, outboxWhereForPerson } from './personal-data-outbox';

@Injectable()
export class PrivacyService {
    private readonly logger = new Logger(PrivacyService.name);

    constructor(
        private readonly prisma: PrismaService,
        private readonly consentService: ConsentService,
        private readonly resourceService: ResourceService,
        private readonly audit: AuditService,
    ) {}

    /** Audit label for a data subject: never the email itself (feature 005, research R3). */
    static subjectLabel(emailHash: string): string {
        return `Data subject ${emailHash.slice(0, 8)}`;
    }

    private normalizeEmail(email: string): string {
        if (!email || typeof email !== 'string' || !email.includes('@')) {
            throw new BadRequestException('A valid email address is required');
        }
        return email.trim().toLowerCase();
    }

    /**
     * Everything held for an email, limited to the parts the caller may erase (a leads role gets no applicant data and the
     * other way round). `omitted` names what was left out, so a short export is never mistaken for a complete one.
     */
    async exportForEmail(rawEmail: string, parts: { leads: boolean; applications: boolean } = { leads: true, applications: true }) {
        const email = this.normalizeEmail(rawEmail);

        const subjectTypes = [...(parts.leads ? (['contact', 'quote'] as const) : []), ...(parts.applications ? (['application'] as const) : [])];
        const [leads, applications, consentRecords] = await Promise.all([
            parts.leads ? this.prisma.contact.findMany({ where: { email } }) : [],
            parts.applications ? this.prisma.jobApplication.findMany({ where: { email } }) : [],
            subjectTypes.length === 0
                ? []
                : this.prisma.consentRecord.findMany({
                      where: parts.leads && parts.applications ? { email } : { email, subjectType: { in: [...subjectTypes] } },
                  }),
        ]);
        const omitted = [...(parts.leads ? [] : ['leads']), ...(parts.applications ? [] : ['applications'])];

        // Recorded before any data leaves the server: no event, no export (fail-closed).
        const emailHash = this.consentService.hashEmail(email);
        await this.audit.record({
            action: 'privacy.export',
            targetType: 'privacy',
            targetId: emailHash,
            targetLabel: PrivacyService.subjectLabel(emailHash),
            meta: { emailHash, counts: { leads: leads.length, applications: applications.length, consentRecords: consentRecords.length }, omitted },
        });

        return {
            email,
            exportedAt: new Date().toISOString(),
            leads,
            applications,
            consentRecords,
            omitted,
        };
    }

    async eraseForEmail(
        rawEmail: string,
        confirm: boolean,
        requestedById: string,
    ) {
        const email = this.normalizeEmail(rawEmail);
        if (confirm !== true) {
            throw new BadRequestException('Explicit confirmation (confirm: true) is required for PDPL erasure');
        }

        const applications = await this.prisma.jobApplication.findMany({
            where: { email },
        });

        // Delete every CV file first. If any cannot be deleted, stop before touching the database: the records stay,
        // the admin sees an error and can retry. Reporting success while a CV is still stored would break PDPL erasure.
        let resumesDeletedCount = 0;
        const failedResumes: string[] = [];
        for (const app of applications) {
            if (app.resumeKey) {
                try {
                    await this.resourceService.deleteStoredFile(app.resumeKey);
                    resumesDeletedCount++;
                } catch (err) {
                    failedResumes.push(app.id);
                    this.logger.error(
                        `Could not delete the CV of application ${app.id} during PDPL erasure: ${(err as Error).message}`,
                    );
                }
            }
        }
        if (failedResumes.length > 0) {
            throw new InternalServerErrorException(
                `Erasure stopped: ${failedResumes.length} CV file(s) could not be deleted. No records were erased; try again.`,
            );
        }

        const emailHash = this.consentService.hashEmail(email);

        const leads = await this.prisma.contact.findMany({ where: { email }, select: { id: true } });
        const outboxWhere = outboxWhereForPerson({
            email,
            leadIds: leads.map((l: { id: string }) => l.id),
            applicationIds: applications.map((a: { id: string }) => a.id),
        });

        const erasureLog = await this.prisma.$transaction(async (tx: any) => {
            const deletedLeads = await tx.contact.deleteMany({ where: { email } });
            const deletedApps = await tx.jobApplication.deleteMany({ where: { email } });
            const deletedConsents = await tx.consentRecord.deleteMany({ where: { email } });
            // Queued and sent emails keep name, email, mobile and the message or motivation (ADM-03).
            const deletedEmails = outboxWhere ? await tx.emailOutbox.deleteMany({ where: outboxWhere }) : { count: 0 };

            const itemsErased = {
                leadsCount: deletedLeads.count ?? 0,
                applicationsCount: deletedApps.count ?? 0,
                consentRecordsCount: deletedConsents.count ?? 0,
                emailsCount: deletedEmails.count ?? 0,
                resumesDeletedCount,
            };
            const log = await tx.erasureLog.create({ data: { emailHash, requestedById, itemsErased } });
            // Same transaction: if the audit event cannot be written, nothing is erased (fail-closed).
            await this.audit.record(
                {
                    action: 'privacy.erase',
                    targetType: 'privacy',
                    targetId: emailHash,
                    targetLabel: PrivacyService.subjectLabel(emailHash),
                    meta: { erasureLogId: log.id, emailHash, itemsErased },
                },
                tx,
            );
            return log;
        });

        return {
            ok: true,
            erasureLog,
        };
    }

    @Cron(CronExpression.EVERY_DAY_AT_3AM)
    async purgeExpiredApplications(): Promise<number> {
        const section = await this.prisma.section
            .findUnique({ where: { type: 'notification-settings' } })
            .catch(() => null);
        const retentionMonths =
            Number((section?.data as any)?.retentionMonths) > 0
                ? Number((section?.data as any).retentionMonths)
                : 12;

        const cutoff = new Date();
        cutoff.setMonth(cutoff.getMonth() - retentionMonths);

        const expiredApps = await this.prisma.jobApplication.findMany({
            where: {
                createdAt: { lt: cutoff },
            },
        });

        if (expiredApps.length === 0) {
            return 0;
        }

        // An application whose CV could not be deleted keeps its row, so the next run retries it.
        let resumesDeleted = 0;
        const appIds: string[] = [];
        for (const app of expiredApps) {
            if (app.resumeKey) {
                try {
                    await this.resourceService.deleteStoredFile(app.resumeKey);
                    resumesDeleted++;
                } catch (err) {
                    this.logger.error(
                        `Retention: could not delete the CV of application ${app.id}, keeping it for the next run: ${(err as Error).message}`,
                    );
                    continue;
                }
            }
            appIds.push(app.id);
        }
        if (appIds.length === 0) {
            return 0;
        }

        await this.prisma.$transaction(async (tx: any) => {
            await tx.consentRecord.deleteMany({
                where: {
                    subjectType: 'application',
                    subjectId: { in: appIds },
                },
            });
            await tx.jobApplication.deleteMany({
                where: { id: { in: appIds } },
            });
            const outboxWhere = outboxWhereForPerson({ applicationIds: appIds });
            if (outboxWhere) await tx.emailOutbox.deleteMany({ where: outboxWhere });
            // Older acknowledgements carry no application id: matched by recipient and creation time instead.
            const purged = expiredApps.filter((app: { id: string }) => appIds.includes(app.id));
            const legacyAckIds = await legacyApplicationAckIds(tx.emailOutbox, purged);
            if (legacyAckIds.length > 0) await tx.emailOutbox.deleteMany({ where: { id: { in: legacyAckIds } } });
            const batchHash = this.consentService.hashEmail(`retention-batch-${cutoff.toISOString()}`);
            const itemsErased = { applicationsCount: appIds.length, resumesDeletedCount: resumesDeleted, retentionMonths };
            const log = await tx.erasureLog.create({
                data: { emailHash: batchHash, requestedById: 'system-retention', itemsErased },
            });
            await this.audit.record(
                {
                    action: 'privacy.erase',
                    targetType: 'privacy',
                    targetId: batchHash,
                    targetLabel: 'Application retention',
                    meta: { erasureLogId: log.id, emailHash: batchHash, itemsErased, retention: true },
                    actor: { id: null, name: 'System', kind: 'system' },
                },
                tx,
            );
        });

        return appIds.length;
    }
}
