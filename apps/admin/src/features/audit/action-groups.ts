import type { AuditAction } from '@repo/shared'

export type AuditActionGroup = 'content' | 'settings' | 'people' | 'privacy' | 'misc'

/** How the action filter groups actions (one list per area, as in the spec's filter bar). */
export const AUDIT_ACTION_GROUPS: Record<AuditActionGroup, AuditAction[]> = {
  content: [
    'content.create',
    'content.update',
    'content.publish',
    'content.unpublish',
    'content.delete',
    'content.reorder',
    'section.update',
    'revision.restore',
    'redirect.create',
    'redirect.update',
    'redirect.delete',
    'redirect.import',
    'media.alt_update',
    'media.delete',
  ],
  settings: ['settings.update', 'estimator.update', 'system.maintenance_on', 'system.maintenance_off', 'system.refresh'],
  people: [
    'auth.sign_in.success',
    'auth.sign_in.failure',
    'user.create',
    'user.update',
    'user.deactivate',
    'user.delete',
    'user.permissions',
    'user.role',
    'role.create',
    'role.update',
    'role.delete',
    'lead.update',
    'lead.bulk_update',
    'application.update',
    'application.bulk_update',
  ],
  privacy: ['cv.view', 'cv.download', 'privacy.export', 'privacy.erase', 'audit.export', 'audit.prune'],
  misc: ['admin.write'],
}
