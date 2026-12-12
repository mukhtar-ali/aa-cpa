import { Injectable } from '@nestjs/common';
import { DEFAULT_FOLLOW_UP_TEMPLATES, type FollowUpTemplatesModel, type MaintenancePublicModel, MaintenanceSettingsModel, RefreshResultModel, SystemSettingsViewModel } from '@repo/shared';
import { AuditService } from '@/audit/audit.service';
import { customEnv } from '@/config/custom-env';
import { OutboxWorker } from '@/outbox/outbox.worker';
import { enqueueRevalidate } from '@/outbox/revalidate';
import { PrismaService } from '@/prisma/prisma.service';
import { SectionService } from '@/section/section.service';

/** Stored as a section, but only ever read and written here (research R1, fix S1). */
export const SYSTEM_SECTION = 'system-settings';

interface StoredMaintenance {
    enabled?: boolean;
    messageAr?: string;
    messageEn?: string;
    endsAt?: string | null;
    changedById?: string | null;
    changedAt?: string | null;
}

/** How long "Refresh public site" waits for the website to answer before saying it did not. */
export const REFRESH_WAIT_MS = 10_000;

@Injectable()
export class SystemService {
    constructor(
        private readonly prisma: PrismaService,
        private readonly sections: SectionService,
        private readonly outbox: OutboxWorker,
        private readonly audit: AuditService,
    ) {}

    private async stored(): Promise<{ maintenance?: StoredMaintenance; followUp?: Partial<FollowUpTemplatesModel> }> {
        const section = await this.prisma.section.findUnique({ where: { type: SYSTEM_SECTION } });
        return (section?.data as { maintenance?: StoredMaintenance } | null) ?? {};
    }

    private static ended(maintenance: StoredMaintenance) {
        return Boolean(maintenance.endsAt && Date.parse(maintenance.endsAt) <= Date.now());
    }

    async getSettings(): Promise<SystemSettingsViewModel> {
        const maintenance = (await this.stored()).maintenance ?? {};
        const ended = SystemService.ended(maintenance);
        return {
            maintenance: {
                enabled: Boolean(maintenance.enabled) && !ended,
                messageAr: maintenance.messageAr ?? '',
                messageEn: maintenance.messageEn ?? '',
                endsAt: maintenance.endsAt ?? null,
                ended: Boolean(maintenance.enabled) && ended,
                changedAt: maintenance.changedAt ?? null,
            },
        };
    }

    async updateMaintenance(input: MaintenanceSettingsModel, userId: string) {
        const current = await this.stored();
        const maintenance: StoredMaintenance = {
            enabled: input.enabled,
            messageAr: input.messageAr,
            messageEn: input.messageEn,
            // An end time only means something while maintenance is on.
            endsAt: input.enabled ? input.endsAt : null,
            changedById: userId,
            changedAt: new Date().toISOString(),
        };
        await this.sections.updateSection(SYSTEM_SECTION, { ...current, maintenance }, {
            auditAction: input.enabled ? 'system.maintenance_on' : 'system.maintenance_off',
        });
        await enqueueRevalidate(this.prisma, ['maintenance']);
        return { message: input.enabled ? 'Maintenance mode is on.' : 'Maintenance mode is off.' };
    }

    async getPublicMaintenance(lang: 'ar' | 'en'): Promise<MaintenancePublicModel> {
        const maintenance = (await this.stored()).maintenance ?? {};
        const enabled = Boolean(maintenance.enabled) && !SystemService.ended(maintenance);
        return {
            enabled,
            message: enabled ? ((lang === 'en' ? maintenance.messageEn : maintenance.messageAr) ?? '') : '',
            endsAt: enabled ? (maintenance.endsAt ?? null) : null,
        };
    }

    async getFollowUpTemplates(): Promise<FollowUpTemplatesModel> {
        return { ...DEFAULT_FOLLOW_UP_TEMPLATES, ...(await this.stored()).followUp };
    }

    async updateFollowUpTemplates(input: FollowUpTemplatesModel) {
        const current = await this.stored();
        await this.sections.updateSection(SYSTEM_SECTION, { ...current, followUp: input }, { auditAction: 'settings.update' });
        return { message: 'Follow-up templates saved.' };
    }

    /** Marks every cached page of the website stale and reports whether the website took it. */
    async refreshSite(): Promise<RefreshResultModel> {
        const result = await this.sendRefresh();
        await this.audit.record({ action: 'system.refresh', targetType: 'system', targetId: null, meta: { ok: result.ok } });
        return result;
    }

    private async sendRefresh(): Promise<RefreshResultModel> {
        // Without the address the queue marks the refresh "sent" without sending anything.
        if (!customEnv.WEB_REVALIDATE_URL) return { ok: false, error: 'The website address for refreshing is not set on the server.' };

        const row = await enqueueRevalidate(this.prisma, ['site']);
        const deadline = Date.now() + REFRESH_WAIT_MS;
        while (Date.now() < deadline) {
            // Send it now instead of at the next half-minute; if a run is already under way, this one is in it or the next.
            await this.outbox.processBatch(0);
            const current = await this.prisma.emailOutbox.findUnique({ where: { id: row.id } });
            if (current?.status === 'sent') return { ok: true, deliveredAt: (current.sentAt ?? new Date()).toISOString() };
            if (current && current.status !== 'sending' && current.lastError) return { ok: false, error: current.lastError };
            await new Promise((resolve) => setTimeout(resolve, 250));
        }
        return { ok: false, error: 'The website did not answer in time. The refresh stays queued and will be tried again.' };
    }
}
