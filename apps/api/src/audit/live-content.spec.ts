import { ForbiddenException } from '@nestjs/common';
import { PermissionEnum as P } from '@repo/shared';
import { ContentAuditService } from './content-audit.service';
import { assertMayChangeLive } from './live-content';
import { runWithAuditContext } from './request-context';

const as = <T>(permissions: P[], run: () => T) => runWithAuditContext({ req: { user: { id: 'u', permissions } } }, run);

describe('the Publish rule', () => {
    it('lets through someone with the tick, and scripts with no signed-in user', () => {
        expect(() => as([P.AdminPortalNewsPublish], () => assertMayChangeLive(P.AdminPortalNewsPublish))).not.toThrow();
        expect(() => assertMayChangeLive(P.AdminPortalNewsPublish)).not.toThrow();
    });

    it('refuses someone without it, even holding another area’s Publish', () => {
        expect(() => as([P.AdminPortalNewsUpdate, P.AdminPortalServicesPublish], () => assertMayChangeLive(P.AdminPortalNewsPublish))).toThrow(
            ForbiddenException,
        );
    });

    it('counts a published item as live, and one that cannot be a draft as live while it exists', () => {
        expect(ContentAuditService.isLive('service', { isPublished: true, isDeleted: false })).toBe(true);
        expect(ContentAuditService.isLive('service', { isPublished: false, isDeleted: false })).toBe(false);
        expect(ContentAuditService.isLive('service', { isPublished: true, isDeleted: true })).toBe(false);
        expect(ContentAuditService.isLive('author', { isDeleted: false })).toBe(true);
        expect(ContentAuditService.isLive('author', null)).toBe(false);
    });
});
