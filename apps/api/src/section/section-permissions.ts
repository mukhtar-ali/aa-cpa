import { PermissionEnum as P, SectionType } from '@repo/shared';

/**
 * Who may read and save each section. One route serves many kinds of section, so the section routes check here instead of
 * through the permissions guard.
 */
function permissionsFor(type: string) {
    if (type === SectionType.EstimatorConfig) return { read: P.AdminPortalEstimatorView, write: P.AdminPortalEstimatorUpdate };
    if (type === SectionType.NotificationSettings || type === SectionType.SpamSettings) {
        return { read: P.AdminPortalNotificationSettingsView, write: P.AdminPortalNotificationSettingsUpdate };
    }
    return { read: P.AdminPortalPagesView, write: P.AdminPortalPagesUpdate };
}

/** Someone who may save a section may also read it. */
export function canReadSection(type: string, userPermissions: readonly string[]) {
    const { read, write } = permissionsFor(type);
    return userPermissions.includes(read) || userPermissions.includes(write);
}

export function canWriteSection(type: string, userPermissions: readonly string[]) {
    return userPermissions.includes(permissionsFor(type).write);
}
