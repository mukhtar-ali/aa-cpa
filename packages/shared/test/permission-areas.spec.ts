import { describe, expect, it } from 'vitest';
import { ALL_PERMISSIONS, CONTENT_EDIT_PERMISSIONS, PERMISSION_AREAS, PERMISSIONS_UI, PermissionEnum as P, withRequiredViews } from '../src';

describe('permission areas', () => {
    it('puts every permission of the catalogue in exactly one area', () => {
        const listed = PERMISSION_AREAS.flatMap((area) => Object.values(area.actions) as P[]);
        expect([...listed].sort()).toEqual([...ALL_PERMISSIONS].sort());
        expect(PERMISSIONS_UI.flatMap((group) => group.permissions)).toHaveLength(ALL_PERMISSIONS.length);
    });

    it('adds View to any other action of the same area only', () => {
        expect(withRequiredViews([P.AdminPortalServicesPublish])).toEqual([P.AdminPortalServicesPublish, P.AdminPortalServicesView]);
        expect(withRequiredViews([P.AdminPortalLeadsErase])).toContain(P.AdminPortalLeadsView);
        // An area without a View stays as it is, and nothing is added twice.
        expect(withRequiredViews([P.AdminPortalSystemControl])).toEqual([P.AdminPortalSystemControl]);
        expect(withRequiredViews([P.AdminPortalPagesView, P.AdminPortalPagesUpdate])).toHaveLength(2);
    });

    it('counts add and edit in content areas as editing content', () => {
        expect(CONTENT_EDIT_PERMISSIONS).toContain(P.AdminPortalPagesUpdate);
        expect(CONTENT_EDIT_PERMISSIONS).toContain(P.AdminPortalNewsCreate);
        expect(CONTENT_EDIT_PERMISSIONS).not.toContain(P.AdminPortalNewsDelete);
        expect(CONTENT_EDIT_PERMISSIONS).not.toContain(P.AdminPortalUsersUpdate);
    });
});
