import { ALL_PERMISSIONS, PermissionEnum as P } from '@repo/shared';
import { isFullHolder, mapLegacyPermissions } from './role-mapping';
import { effectivePermissions } from './role-permissions';

const map = (...held: string[]) => mapLegacyPermissions(held).sort();
const sorted = (...expected: P[]) => expected.sort();

describe('converting old permissions', () => {
    it.each(['services', 'sectors', 'news', 'careers'])('lets whoever could edit %s also publish it', (area) => {
        expect(map(`admin_portal.${area}.update`)).toEqual([`admin_portal.${area}.publish`, `admin_portal.${area}.update`]);
        expect(map(`admin_portal.${area}.view`, `admin_portal.${area}.create`, `admin_portal.${area}.delete`)).toHaveLength(3);
    });

    it('splits site content into the reference lists and the pages', () => {
        expect(map('admin_portal.site_content.view')).toEqual(sorted(P.AdminPortalSiteContentView, P.AdminPortalPagesView));
        expect(map('admin_portal.site_content.update')).toEqual(
            sorted(
                P.AdminPortalSiteContentCreate, P.AdminPortalSiteContentUpdate, P.AdminPortalSiteContentDelete,
                P.AdminPortalSiteContentPublish, P.AdminPortalPagesUpdate, P.AdminPortalPagesPublish,
            ),
        );
    });

    it('gives Manage Content what it opened and nothing more', () => {
        const held = map('admin_portal.manage_content');
        expect(held).toContain(P.AdminPortalPagesPublish);
        expect(held).toContain(P.AdminPortalPageSeoUpdate);
        expect(held).toContain(P.AdminPortalSystemSettingsUpdate);
        expect(held).toContain(P.AdminPortalEstimatorUpdate);
        // It never opened the reference lists, the redirects or the email outbox.
        expect(held.filter((p) => /site_content|\.seo\.|email_delivery/.test(p))).toEqual([]);
    });

    it('turns "SEO" into redirects and notification settings into the settings and the outbox', () => {
        expect(map('admin_portal.seo.view')).toEqual([P.AdminPortalRedirectsView]);
        expect(map('admin_portal.seo.update')).toEqual(sorted(P.AdminPortalRedirectsCreate, P.AdminPortalRedirectsUpdate, P.AdminPortalRedirectsDelete));
        expect(map('admin_portal.settings.notifications')).toEqual(
            sorted(
                P.AdminPortalNotificationSettingsView, P.AdminPortalNotificationSettingsUpdate,
                P.AdminPortalEmailDeliveryView, P.AdminPortalEmailDeliveryUpdate,
            ),
        );
    });

    it('lets whoever could set permissions manage roles, and drops the unused users.update', () => {
        expect(map('permissions.update')).toEqual(
            sorted(P.AdminPortalRolesView, P.AdminPortalRolesCreate, P.AdminPortalRolesUpdate, P.AdminPortalRolesDelete, P.AdminPortalUsersUpdate),
        );
        expect(map('admin_portal.users.update')).toEqual([]);
    });

    it('keeps everything else and drops unknown values', () => {
        expect(map(P.AdminPortalLeadsExport, 'admin_portal.projects.create')).toEqual([P.AdminPortalLeadsExport]);
        expect(map('admin_portal.media.manage')).toEqual(sorted(P.AdminPortalMediaView, P.AdminPortalMediaUpdate, P.AdminPortalMediaDelete));
    });

    it('recognises someone who held everything, with or without the 005 permissions', () => {
        const before = [
            'permissions.update', 'admin_portal.manage_content', 'admin_portal.settings.notifications', 'monitoring.view',
            'admin_portal.estimator.update', 'admin_portal.seo.view', 'admin_portal.seo.update',
            'admin_portal.site_content.view', 'admin_portal.site_content.update',
            ...['create', 'update', 'delete', 'view', 'activate'].map((a) => `admin_portal.users.${a}`),
            ...['services', 'sectors', 'news', 'careers'].flatMap((area) => ['create', 'update', 'delete', 'view'].map((a) => `admin_portal.${area}.${a}`)),
            ...['leads', 'applications'].flatMap((area) => ['view', 'update', 'export', 'erase'].map((a) => `admin_portal.${area}.${a}`)),
        ];
        expect(isFullHolder(before)).toBe(true);
        expect(isFullHolder(before.filter((p) => p !== 'admin_portal.leads.erase'))).toBe(false);
    });
});

describe('effective permissions', () => {
    it('is the whole catalogue for Super Admin, the stored list otherwise, and nothing without a role', () => {
        expect(effectivePermissions({ isSuperAdmin: true, permissions: [] })).toEqual(ALL_PERMISSIONS);
        expect(effectivePermissions({ isSuperAdmin: false, permissions: [P.MonitoringView, 'gone.permission'] })).toEqual([P.MonitoringView]);
        expect(effectivePermissions(null)).toEqual([]);
    });
});
