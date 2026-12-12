import { Injectable, Logger, NotFoundException, OnApplicationBootstrap } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { AuditAction, AuditTargetType } from '@repo/shared';
import { diffAllowed } from '@/audit/audit-redaction';
import { AuditService } from '@/audit/audit.service';
import { encryptSecret, isEncryptedSecret, SMTP_PASS_PURPOSE } from '@/common/secret-box';
import { customEnv } from '@/config/custom-env';
import { PrismaService } from '@/prisma/prisma.service';

/** Section types that hold settings rather than page content (audited as `settings.update`, secrets dropped). */
export const SETTINGS_SECTION_TYPES = new Set([
    'email-settings',
    'notification-settings',
    'spam-settings',
    'seo-global',
    'website-info',
    'system-settings',
]);

export interface SectionSaveContext {
    /** Replaces the default audit action (the system service passes `system.maintenance_on|off`). */
    auditAction?: AuditAction;
    /** Set when the save restores a revision (Story 9). */
    restoredFromId?: string;
}

export interface SectionSave {
    type: string;
    data: unknown;
    /** What the save replaced, if the section existed. */
    before: { data: unknown; updatedAt: Date } | null;
    ctx: SectionSaveContext;
}

/** Runs inside a section save's transaction (revisions, Story 9). */
export type SectionSaveHook = (tx: Prisma.TransactionClient, save: SectionSave) => Promise<void>;

export function auditTargetForSection(type: string, action?: AuditAction): { action: AuditAction; targetType: AuditTargetType } {
    const targetType: AuditTargetType =
        action?.startsWith('system.') ? 'system' : type === 'estimator-config' ? 'estimator' : SETTINGS_SECTION_TYPES.has(type) ? 'settings' : 'section';
    const fallback: AuditAction = targetType === 'estimator' ? 'estimator.update' : targetType === 'settings' ? 'settings.update' : 'section.update';
    return { action: action ?? fallback, targetType };
}

@Injectable()
export class SectionService implements OnApplicationBootstrap {
    private readonly logger = new Logger(SectionService.name);

    private readonly saveHooks: SectionSaveHook[] = [];

    constructor(
        private prisma: PrismaService,
        private readonly audit: AuditService,
    ) {}

    /** Lets another module run code inside every section save's transaction (revisions, Story 9). */
    registerSaveHook(hook: SectionSaveHook) {
        this.saveHooks.push(hook);
    }

    async onApplicationBootstrap() {
        try {
            await this.encryptLegacySmtpPassword();
        } catch (err) {
            // Never block startup; the value keeps working as legacy plaintext and is retried next boot.
            this.logger.error({ err }, 'Could not encrypt the stored SMTP password');
        }
    }

    /**
     * One-time upgrade: before the SMTP password was encrypted at rest it sat in plaintext in the
     * `email-settings` section. Encrypt such a value on startup instead of waiting for an admin to
     * re-save the form. Idempotent: already-encrypted or empty values are left alone.
     */
    async encryptLegacySmtpPassword(): Promise<boolean> {
        const section = await this.prisma.section.findUnique({ where: { type: 'email-settings' } });
        const data = section?.data as Record<string, unknown> | null | undefined;
        const stored = data?.smtpPass;
        if (typeof stored !== 'string' || stored === '' || isEncryptedSecret(stored)) return false;
        if (!customEnv.JWT_SECRET) {
            this.logger.warn('JWT_SECRET is empty; leaving the stored SMTP password unencrypted.');
            return false;
        }
        await this.prisma.section.update({
            where: { type: 'email-settings' },
            data: { data: { ...data, smtpPass: encryptSecret(stored, customEnv.JWT_SECRET, SMTP_PASS_PURPOSE) } },
        });
        this.logger.log('Encrypted the legacy plaintext SMTP password stored in the email settings.');
        return true;
    }

    async getSection(type: string) {
        const section = await this.prisma.section.findUnique({ where: { type } });
        if (!section) throw new NotFoundException(`Section '${type}' not found`);
        return section.data;
    }

    /**
     * Saves a section and records exactly one audit event in the same transaction (feature 005): `estimator.update` for
     * the estimator pricing, `settings.update` for settings sections, `section.update` otherwise, or `ctx.auditAction`.
     * If the event cannot be written the save is rolled back (fail-closed). The actor comes from the request context.
     */
    async updateSection(type: string, data: any, ctx: SectionSaveContext = {}) {
        return this.prisma.$transaction(async (tx) => {
            const before = await tx.section.findUnique({ where: { type } });
            const saved = await tx.section.upsert({
                where: { type },
                update: { data },
                create: { type, data },
            });
            const { action, targetType } = auditTargetForSection(type, ctx.auditAction);
            await this.audit.record(
                {
                    action,
                    targetType,
                    targetId: type,
                    targetLabel: type,
                    changes: diffAllowed(targetType, before?.data ?? null, data),
                    meta: ctx.restoredFromId ? { restoredFromId: ctx.restoredFromId } : null,
                },
                tx,
            );
            for (const hook of this.saveHooks) await hook(tx, { type, data, before, ctx });
            return saved;
        });
    }
}
