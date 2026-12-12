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
        expect(reach(P.AdminPortalSiteContentView)).toEqual({ read: PAGES, write: [] });
        expect(reach(P.AdminPortalSiteContentUpdate)).toEqual({ read: PAGES, write: PAGES });
        expect(reach(P.AdminPortalEstimatorUpdate)).toEqual({ read: [SectionType.EstimatorConfig], write: [SectionType.EstimatorConfig] });
        expect(reach(P.AdminPortalSettingsNotifications)).toEqual({ read: SETTINGS, write: SETTINGS });
    });

    it('keeps Manage Content covering everything, and nothing else covering anything', () => {
        expect(reach(P.AdminPortalManageContent)).toEqual({ read: ALL, write: ALL });
        expect(reach(P.AdminPortalServicesUpdate, P.AdminPortalNewsUpdate)).toEqual({ read: [], write: [] });
        expect(reach()).toEqual({ read: [], write: [] });
    });
});
