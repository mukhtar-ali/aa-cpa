import { PermissionEnum, SectionType } from '@repo/shared';

/**
 * Who may read and save each section (the permissions guard asks for every permission listed on a route, so the section
 * routes check here instead: one route serves many kinds of section). The legacy "Manage Content" permission covers all.
 */
function allowed(userPermissions: readonly string[], ...anyOf: PermissionEnum[]) {
    return [PermissionEnum.AdminPortalManageContent, ...anyOf].some((permission) => userPermissions.includes(permission));
}

const SETTINGS_TYPES: string[] = [SectionType.NotificationSettings, SectionType.SpamSettings];

export function canReadSection(type: string, userPermissions: readonly string[]) {
    if (type === SectionType.EstimatorConfig) return allowed(userPermissions, PermissionEnum.AdminPortalEstimatorUpdate);
    if (SETTINGS_TYPES.includes(type)) return allowed(userPermissions, PermissionEnum.AdminPortalSettingsNotifications);
    return allowed(userPermissions, PermissionEnum.AdminPortalSiteContentView, PermissionEnum.AdminPortalSiteContentUpdate);
}

export function canWriteSection(type: string, userPermissions: readonly string[]) {
    if (type === SectionType.EstimatorConfig) return allowed(userPermissions, PermissionEnum.AdminPortalEstimatorUpdate);
    if (SETTINGS_TYPES.includes(type)) return allowed(userPermissions, PermissionEnum.AdminPortalSettingsNotifications);
    return allowed(userPermissions, PermissionEnum.AdminPortalSiteContentUpdate);
}
