import { PermissionEnum as P } from '../enums/premissions.enum';

export const PERMISSION_ACTIONS = ['view', 'create', 'update', 'delete', 'publish', 'export', 'erase', 'activate', 'control'] as const;
export type PermissionAction = (typeof PERMISSION_ACTIONS)[number];

export interface PermissionArea {
    key: string;
    actions: Partial<Record<PermissionAction, P>>;
}

const content = (view: P, create: P, update: P, remove: P, publish: P) => ({ view, create, update, delete: remove, publish });

/** The role editor's grid: one row per area, one column per action. Every catalogue value appears exactly once. */
export const PERMISSION_AREAS = [
    { key: 'services', actions: content(P.AdminPortalServicesView, P.AdminPortalServicesCreate, P.AdminPortalServicesUpdate, P.AdminPortalServicesDelete, P.AdminPortalServicesPublish) },
    { key: 'sectors', actions: content(P.AdminPortalSectorsView, P.AdminPortalSectorsCreate, P.AdminPortalSectorsUpdate, P.AdminPortalSectorsDelete, P.AdminPortalSectorsPublish) },
    { key: 'news', actions: content(P.AdminPortalNewsView, P.AdminPortalNewsCreate, P.AdminPortalNewsUpdate, P.AdminPortalNewsDelete, P.AdminPortalNewsPublish) },
    { key: 'careers', actions: content(P.AdminPortalCareersView, P.AdminPortalCareersCreate, P.AdminPortalCareersUpdate, P.AdminPortalCareersDelete, P.AdminPortalCareersPublish) },
    { key: 'pages', actions: { view: P.AdminPortalPagesView, update: P.AdminPortalPagesUpdate, publish: P.AdminPortalPagesPublish } },
    { key: 'site_content', actions: content(P.AdminPortalSiteContentView, P.AdminPortalSiteContentCreate, P.AdminPortalSiteContentUpdate, P.AdminPortalSiteContentDelete, P.AdminPortalSiteContentPublish) },
    { key: 'page_seo', actions: { view: P.AdminPortalPageSeoView, update: P.AdminPortalPageSeoUpdate } },
    { key: 'redirects', actions: { view: P.AdminPortalRedirectsView, create: P.AdminPortalRedirectsCreate, update: P.AdminPortalRedirectsUpdate, delete: P.AdminPortalRedirectsDelete } },
    { key: 'leads', actions: { view: P.AdminPortalLeadsView, update: P.AdminPortalLeadsUpdate, export: P.AdminPortalLeadsExport, erase: P.AdminPortalLeadsErase } },
    { key: 'applications', actions: { view: P.AdminPortalApplicationsView, update: P.AdminPortalApplicationsUpdate, export: P.AdminPortalApplicationsExport, erase: P.AdminPortalApplicationsErase } },
    { key: 'estimator', actions: { view: P.AdminPortalEstimatorView, update: P.AdminPortalEstimatorUpdate } },
    { key: 'notification_settings', actions: { view: P.AdminPortalNotificationSettingsView, update: P.AdminPortalNotificationSettingsUpdate } },
    { key: 'email_delivery', actions: { view: P.AdminPortalEmailDeliveryView, update: P.AdminPortalEmailDeliveryUpdate } },
    { key: 'system_settings', actions: { view: P.AdminPortalSystemSettingsView, update: P.AdminPortalSystemSettingsUpdate } },
    { key: 'media', actions: { view: P.AdminPortalMediaView, update: P.AdminPortalMediaUpdate, delete: P.AdminPortalMediaDelete } },
    { key: 'users', actions: { view: P.AdminPortalUsersView, create: P.AdminPortalUsersCreate, update: P.AdminPortalUsersUpdate, delete: P.AdminPortalUsersDelete, activate: P.AdminPortalUsersActivate } },
    { key: 'roles', actions: { view: P.AdminPortalRolesView, create: P.AdminPortalRolesCreate, update: P.AdminPortalRolesUpdate, delete: P.AdminPortalRolesDelete } },
    { key: 'audit', actions: { view: P.AdminPortalAuditView, export: P.AdminPortalAuditExport } },
    { key: 'monitoring', actions: { view: P.MonitoringView } },
    { key: 'system', actions: { control: P.AdminPortalSystemControl } },
] as const satisfies readonly PermissionArea[];

export type PermissionAreaKey = (typeof PERMISSION_AREAS)[number]['key'];

const areas: readonly PermissionArea[] = PERMISSION_AREAS;

/** A role that may add, edit, delete, publish, export or erase in an area may also view it. */
export function withRequiredViews(permissions: readonly P[]): P[] {
    const held = new Set(permissions);
    for (const area of areas) {
        const view = area.actions.view;
        if (view && Object.values(area.actions).some((permission) => held.has(permission))) held.add(view);
    }
    return [...held];
}

/** Holding any of these means "can add or edit content", which is what uploading a file needs. */
export const CONTENT_EDIT_PERMISSIONS: P[] = areas
    .filter((area) => ['services', 'sectors', 'news', 'careers', 'pages', 'site_content'].includes(area.key))
    .flatMap((area) => [area.actions.create, area.actions.update])
    .filter((permission): permission is P => Boolean(permission));

export interface PermissionUI {
    key: P;
    displayName: string;
}

export interface PermissionGroupUI {
    group: string;
    displayName: string;
    permissions: PermissionUI[];
}

const AREA_NAMES: Record<PermissionAreaKey, string> = {
    services: 'Services',
    sectors: 'Sectors',
    news: 'Articles',
    careers: 'Careers',
    pages: 'Page content',
    site_content: 'Reference lists',
    page_seo: 'Page SEO',
    redirects: 'Redirects',
    leads: 'Leads and contacts',
    applications: 'Job applications',
    estimator: 'Fee estimator',
    notification_settings: 'Notification and spam settings',
    email_delivery: 'Email delivery',
    system_settings: 'Email and website settings',
    media: 'Media library',
    users: 'Users',
    roles: 'Roles',
    audit: 'Audit log',
    monitoring: 'System monitoring',
    system: 'Maintenance and site refresh',
};

const ACTION_NAMES: Record<PermissionAction, string> = {
    view: 'View', create: 'Add', update: 'Edit', delete: 'Delete', publish: 'Publish',
    export: 'Export', erase: 'Erase', activate: 'Activate', control: 'Control',
};

export const PERMISSIONS_UI: PermissionGroupUI[] = PERMISSION_AREAS.map((area) => ({
    group: area.key,
    displayName: AREA_NAMES[area.key],
    permissions: PERMISSION_ACTIONS.filter((action) => action in area.actions).map((action) => ({
        key: (area.actions as PermissionArea['actions'])[action]!,
        displayName: `${ACTION_NAMES[action]}: ${AREA_NAMES[area.key]}`,
    })),
}));
