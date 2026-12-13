import { PermissionEnum as P, SectionType } from '@repo/shared';

/**
 * Who may read and save each section. One route serves many kinds of section, so the section routes check here instead of
 * through the permissions guard.
 */
function permissionsFor(type: string) {
    if (type === SectionType.EstimatorConfig) return { read: P.AdminPortalEstimatorView, write: [P.AdminPortalEstimatorUpdate] };
    if (type === SectionType.NotificationSettings || type === SectionType.SpamSettings) {
        return { read: P.AdminPortalNotificationSettingsView, write: [P.AdminPortalNotificationSettingsUpdate] };
    }
    // These two have their own routes (section.controller.ts) with their own permissions; the generic route must not be a way round them.
    if (type === 'seo-global') return { read: P.AdminPortalPageSeoView, write: [P.AdminPortalPageSeoUpdate] };
    if (type === SectionType.WebsiteInfo) return { read: P.AdminPortalSystemSettingsView, write: [P.AdminPortalSystemSettingsUpdate] };
    // Page content is on the website as soon as it is saved, so saving it also takes Publish.
    return { read: P.AdminPortalPagesView, write: [P.AdminPortalPagesUpdate, P.AdminPortalPagesPublish] };
}

/** Someone who may edit a section may also read it, whether or not they may publish it. */
export function canReadSection(type: string, userPermissions: readonly string[]) {
    const { read, write } = permissionsFor(type);
    return userPermissions.includes(read) || userPermissions.includes(write[0]);
}

/** A preview changes nothing visitors see, so editing is enough (Publish is only for saving). */
export function canPreviewSection(type: string, userPermissions: readonly string[]) {
    return userPermissions.includes(permissionsFor(type).write[0]);
}

export function canWriteSection(type: string, userPermissions: readonly string[]) {
    return permissionsFor(type).write.every((permission) => userPermissions.includes(permission));
}
