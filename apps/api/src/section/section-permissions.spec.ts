import { PermissionEnum, SectionType } from '@repo/shared';
import { canReadSection, canWriteSection } from './section-permissions';

const P = PermissionEnum;
const PAGES = [SectionType.PageHome, SectionType.SiteChrome, SectionType.LegalPrivacy, SectionType.ServiceShared];
const SETTINGS = [SectionType.NotificationSettings, SectionType.SpamSettings];
const ALL = [...PAGES, ...SETTINGS, SectionType.EstimatorConfig];

/** Every type someone holding only `permissions` may read / write. */
const reach = (...permissions: PermissionEnum[]) => ({
    read: ALL.filter((type) => canReadSection(type, permissions)),
    write: ALL.filter((type) => canWriteSection(type, permissions)),
});

describe('section permissions', () => {
    it('lets each kind of section through with its own permission only', () => {
        expect(reach(P.AdminPortalPagesView)).toEqual({ read: PAGES, write: [] });
        // Editing alone does not put page content on the website.
        expect(reach(P.AdminPortalPagesUpdate)).toEqual({ read: PAGES, write: [] });
        expect(reach(P.AdminPortalPagesPublish)).toEqual({ read: [], write: [] });
        expect(reach(P.AdminPortalPagesUpdate, P.AdminPortalPagesPublish)).toEqual({ read: PAGES, write: PAGES });
        expect(reach(P.AdminPortalEstimatorView)).toEqual({ read: [SectionType.EstimatorConfig], write: [] });
        expect(reach(P.AdminPortalEstimatorUpdate)).toEqual({ read: [SectionType.EstimatorConfig], write: [SectionType.EstimatorConfig] });
        expect(reach(P.AdminPortalNotificationSettingsUpdate)).toEqual({ read: SETTINGS, write: SETTINGS });
    });

    it('lets nothing else cover a section', () => {
        expect(reach(P.AdminPortalServicesUpdate, P.AdminPortalNewsUpdate, P.AdminPortalSiteContentUpdate)).toEqual({ read: [], write: [] });
        expect(reach()).toEqual({ read: [], write: [] });
    });
});
