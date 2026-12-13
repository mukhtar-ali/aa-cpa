import { ALL_PERMISSIONS, PermissionEnum as P } from '@repo/shared';

/** Values that existed before roles and are no longer in the catalogue. */
const MANAGE_CONTENT = 'admin_portal.manage_content';
const SETTINGS_NOTIFICATIONS = 'admin_portal.settings.notifications';
const PERMISSIONS_UPDATE = 'permissions.update';
const MEDIA_MANAGE = 'admin_portal.media.manage';

/**
 * What an old per-user permission becomes (feature 006, research R4): exactly what it opened before, no more. A value
 * not listed stays as it is when the catalogue still has it.
 */
const BECOMES: Record<string, P[]> = {
    [P.AdminPortalServicesUpdate]: [P.AdminPortalServicesUpdate, P.AdminPortalServicesPublish],
    [P.AdminPortalSectorsUpdate]: [P.AdminPortalSectorsUpdate, P.AdminPortalSectorsPublish],
    [P.AdminPortalNewsUpdate]: [P.AdminPortalNewsUpdate, P.AdminPortalNewsPublish],
    [P.AdminPortalCareersUpdate]: [P.AdminPortalCareersUpdate, P.AdminPortalCareersPublish],
    // "Site content" used to cover the reference lists and the page sections; they are now two areas.
    [P.AdminPortalSiteContentView]: [P.AdminPortalSiteContentView, P.AdminPortalPagesView],
    [P.AdminPortalSiteContentUpdate]: [
        P.AdminPortalSiteContentCreate, P.AdminPortalSiteContentUpdate, P.AdminPortalSiteContentDelete, P.AdminPortalSiteContentPublish,
        P.AdminPortalPagesUpdate, P.AdminPortalPagesPublish,
    ],
    // "SEO" used to cover redirects only; page SEO belonged to Manage Content.
    [P.AdminPortalRedirectsUpdate]: [P.AdminPortalRedirectsCreate, P.AdminPortalRedirectsUpdate, P.AdminPortalRedirectsDelete],
    [P.AdminPortalEstimatorUpdate]: [P.AdminPortalEstimatorView, P.AdminPortalEstimatorUpdate],
    [SETTINGS_NOTIFICATIONS]: [
        P.AdminPortalNotificationSettingsView, P.AdminPortalNotificationSettingsUpdate,
        P.AdminPortalEmailDeliveryView, P.AdminPortalEmailDeliveryUpdate,
    ],
    [MEDIA_MANAGE]: [P.AdminPortalMediaView, P.AdminPortalMediaUpdate, P.AdminPortalMediaDelete],
    [PERMISSIONS_UPDATE]: [
        P.AdminPortalRolesView, P.AdminPortalRolesCreate, P.AdminPortalRolesUpdate, P.AdminPortalRolesDelete, P.AdminPortalUsersUpdate,
    ],
    // No route used it, and it now lets its holder give people roles; only `permissions.update` above grants it.
    [P.AdminPortalUsersUpdate]: [],
    [MANAGE_CONTENT]: [
        P.AdminPortalPagesView, P.AdminPortalPagesUpdate, P.AdminPortalPagesPublish,
        P.AdminPortalPageSeoView, P.AdminPortalPageSeoUpdate,
        P.AdminPortalNotificationSettingsView, P.AdminPortalNotificationSettingsUpdate,
        P.AdminPortalSystemSettingsView, P.AdminPortalSystemSettingsUpdate,
        P.AdminPortalEstimatorView, P.AdminPortalEstimatorUpdate,
    ],
};

export function mapLegacyPermissions(held: readonly string[]): P[] {
    const result = new Set<string>(held.flatMap((value) => BECOMES[value] ?? [value]));
    return ALL_PERMISSIONS.filter((permission) => result.has(permission));
}

/**
 * The catalogue as it was before roles, without the four permissions feature 005 added (the seed gives those to the
 * super admin, and it may not have run yet on the first start of this release).
 */
const FULL_BEFORE_ROLES = [
    PERMISSIONS_UPDATE, MANAGE_CONTENT, SETTINGS_NOTIFICATIONS, 'monitoring.view', 'admin_portal.estimator.update',
    'admin_portal.seo.view', 'admin_portal.seo.update', 'admin_portal.site_content.view', 'admin_portal.site_content.update',
    ...['create', 'update', 'delete', 'view', 'activate'].map((action) => `admin_portal.users.${action}`),
    ...['services', 'sectors', 'news', 'careers'].flatMap((area) => ['create', 'update', 'delete', 'view'].map((action) => `admin_portal.${area}.${action}`)),
    ...['leads', 'applications'].flatMap((area) => ['view', 'update', 'export', 'erase'].map((action) => `admin_portal.${area}.${action}`)),
];

/** Someone who held everything becomes Super Admin. */
export function isFullHolder(held: readonly string[]): boolean {
    return FULL_BEFORE_ROLES.every((value) => held.includes(value));
}
