import { z } from 'zod';

/**
 * Audit trail (feature 005, contracts/api-additions.md). The action list is closed: a new action is added here first,
 * and the API coverage test fails until it has a row.
 */
export const AUDIT_ACTIONS = [
    'auth.sign_in.success',
    'auth.sign_in.failure',
    'cv.view',
    'cv.download',
    'privacy.export',
    'privacy.erase',
    'estimator.update',
    'content.create',
    'content.update',
    'content.delete',
    'content.publish',
    'content.unpublish',
    'content.reorder',
    'section.update',
    'revision.restore',
    'user.create',
    'user.update',
    'user.deactivate',
    'user.delete',
    'user.permissions',
    'user.role',
    'role.create',
    'role.update',
    'role.delete',
    'redirect.create',
    'redirect.update',
    'redirect.delete',
    'redirect.import',
    'settings.update',
    'system.maintenance_on',
    'system.maintenance_off',
    'system.refresh',
    'lead.update',
    'lead.bulk_update',
    'application.update',
    'application.bulk_update',
    'media.delete',
    'media.alt_update',
    'audit.export',
    'audit.prune',
    'admin.write',
] as const;

export const AuditActionEnum = z.enum(AUDIT_ACTIONS);
export type AuditAction = z.infer<typeof AuditActionEnum>;

export const AUDIT_TARGET_TYPES = [
    'service',
    'sector',
    'article',
    'author',
    'article_category',
    'job',
    'job_department',
    'section',
    'estimator',
    'office',
    'testimonial',
    'client_logo',
    'credential',
    'faq',
    'lead',
    'application',
    'user',
    'role',
    'redirect',
    'settings',
    'media',
    'revision',
    'system',
    'audit',
    'privacy',
] as const;

export const AuditTargetTypeEnum = z.enum(AUDIT_TARGET_TYPES);
export type AuditTargetType = z.infer<typeof AuditTargetTypeEnum>;

export const AuditActorKindEnum = z.enum(['user', 'system', 'anonymous']);

export const AuditChangeSchema = z.object({ from: z.unknown(), to: z.unknown() });

export const AuditEventSchema = z.object({
    id: z.string(),
    at: z.string(),
    actorId: z.string().nullable(),
    actorName: z.string(),
    actorKind: AuditActorKindEnum,
    action: AuditActionEnum,
    targetType: AuditTargetTypeEnum,
    targetId: z.string().nullable(),
    targetLabel: z.string().nullable(),
    changes: z.record(z.string(), AuditChangeSchema).nullable(),
    meta: z.record(z.string(), z.unknown()).nullable(),
    ipAddress: z.string().nullable(),
});
export type AuditEvent = z.infer<typeof AuditEventSchema>;

const isoDate = z
    .string()
    .trim()
    .refine((value) => !Number.isNaN(Date.parse(value)), 'Invalid date');

export const AuditQuerySchema = z.object({
    actorId: z.string().trim().max(36).optional(),
    action: AuditActionEnum.optional(),
    targetType: AuditTargetTypeEnum.optional(),
    targetId: z.string().trim().max(64).optional(),
    q: z.string().trim().max(200).optional(),
    from: isoDate.optional(),
    to: isoDate.optional(),
    cursor: z.string().trim().max(200).optional(),
    limit: z.coerce.number().int().min(1).max(100).default(50),
});
export type AuditQuery = z.infer<typeof AuditQuerySchema>;

export const AuditPageSchema = z.object({
    items: z.array(AuditEventSchema),
    nextCursor: z.string().nullable(),
});
export type AuditPage = z.infer<typeof AuditPageSchema>;
