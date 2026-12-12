/**
 * The fixed catalogue of what can be done in the admin (feature 006). Roles are admin data made of these values; new
 * ones arrive with software releases. Grouped for the role editor in `constants/permission-areas.ts`.
 */
export enum PermissionEnum {
    AdminPortalUsersCreate = 'admin_portal.users.create',
    AdminPortalUsersUpdate = 'admin_portal.users.update',
    AdminPortalUsersDelete = 'admin_portal.users.delete',
    AdminPortalUsersView = 'admin_portal.users.view',
    AdminPortalUsersActivate = 'admin_portal.users.activate',

    AdminPortalRolesView = 'admin_portal.roles.view',
    AdminPortalRolesCreate = 'admin_portal.roles.create',
    AdminPortalRolesUpdate = 'admin_portal.roles.update',
    AdminPortalRolesDelete = 'admin_portal.roles.delete',

    // CPA Services
    AdminPortalServicesCreate = 'admin_portal.services.create',
    AdminPortalServicesUpdate = 'admin_portal.services.update',
    AdminPortalServicesDelete = 'admin_portal.services.delete',
    AdminPortalServicesView = 'admin_portal.services.view',
    AdminPortalServicesPublish = 'admin_portal.services.publish',

    // CPA Sectors
    AdminPortalSectorsCreate = 'admin_portal.sectors.create',
    AdminPortalSectorsUpdate = 'admin_portal.sectors.update',
    AdminPortalSectorsDelete = 'admin_portal.sectors.delete',
    AdminPortalSectorsView = 'admin_portal.sectors.view',
    AdminPortalSectorsPublish = 'admin_portal.sectors.publish',

    // Page sections, header and footer, legal pages
    AdminPortalPagesView = 'admin_portal.pages.view',
    AdminPortalPagesUpdate = 'admin_portal.pages.update',
    AdminPortalPagesPublish = 'admin_portal.pages.publish',

    // Reference lists: offices, questions, testimonials, client logos, credentials
    AdminPortalSiteContentView = 'admin_portal.site_content.view',
    AdminPortalSiteContentCreate = 'admin_portal.site_content.create',
    AdminPortalSiteContentUpdate = 'admin_portal.site_content.update',
    AdminPortalSiteContentDelete = 'admin_portal.site_content.delete',
    AdminPortalSiteContentPublish = 'admin_portal.site_content.publish',

    // CPA Leads (Contact requests + Quote requests)
    AdminPortalLeadsView = 'admin_portal.leads.view',
    AdminPortalLeadsUpdate = 'admin_portal.leads.update',
    AdminPortalLeadsExport = 'admin_portal.leads.export',
    AdminPortalLeadsErase = 'admin_portal.leads.erase',

    // CPA Job Applications
    AdminPortalApplicationsView = 'admin_portal.applications.view',
    AdminPortalApplicationsUpdate = 'admin_portal.applications.update',
    AdminPortalApplicationsExport = 'admin_portal.applications.export',
    AdminPortalApplicationsErase = 'admin_portal.applications.erase',

    // CPA Estimator
    AdminPortalEstimatorView = 'admin_portal.estimator.view',
    AdminPortalEstimatorUpdate = 'admin_portal.estimator.update',

    // Settings: notifications and spam protection, the email outbox, email and website details
    AdminPortalNotificationSettingsView = 'admin_portal.notification_settings.view',
    AdminPortalNotificationSettingsUpdate = 'admin_portal.notification_settings.update',
    AdminPortalEmailDeliveryView = 'admin_portal.email_delivery.view',
    AdminPortalEmailDeliveryUpdate = 'admin_portal.email_delivery.update',
    AdminPortalSystemSettingsView = 'admin_portal.system_settings.view',
    AdminPortalSystemSettingsUpdate = 'admin_portal.system_settings.update',

    // Articles / News
    AdminPortalNewsCreate = 'admin_portal.news.create',
    AdminPortalNewsUpdate = 'admin_portal.news.update',
    AdminPortalNewsDelete = 'admin_portal.news.delete',
    AdminPortalNewsView = 'admin_portal.news.view',
    AdminPortalNewsPublish = 'admin_portal.news.publish',

    // Careers / Jobs
    AdminPortalCareersCreate = 'admin_portal.careers.create',
    AdminPortalCareersUpdate = 'admin_portal.careers.update',
    AdminPortalCareersDelete = 'admin_portal.careers.delete',
    AdminPortalCareersView = 'admin_portal.careers.view',
    AdminPortalCareersPublish = 'admin_portal.careers.publish',

    // Search settings per page and site-wide
    AdminPortalPageSeoView = 'admin_portal.page_seo.view',
    AdminPortalPageSeoUpdate = 'admin_portal.page_seo.update',

    // Redirects (the values keep their original `seo` name)
    AdminPortalRedirectsView = 'admin_portal.seo.view',
    AdminPortalRedirectsCreate = 'admin_portal.seo.create',
    AdminPortalRedirectsUpdate = 'admin_portal.seo.update',
    AdminPortalRedirectsDelete = 'admin_portal.seo.delete',

    MonitoringView = 'monitoring.view',

    // Audit trail (feature 005)
    AdminPortalAuditView = 'admin_portal.audit.view',
    AdminPortalAuditExport = 'admin_portal.audit.export',

    // System controls: maintenance mode and public site refresh (feature 005)
    AdminPortalSystemControl = 'admin_portal.system.control',

    // Media library (feature 005)
    AdminPortalMediaView = 'admin_portal.media.view',
    AdminPortalMediaUpdate = 'admin_portal.media.update',
    AdminPortalMediaDelete = 'admin_portal.media.delete',
}

export const ALL_PERMISSIONS = Object.values(PermissionEnum);
