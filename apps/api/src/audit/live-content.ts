import { ForbiddenException } from '@nestjs/common';
import { PermissionEnum } from '@repo/shared';
import { currentAuditContext } from './request-context';

/**
 * The Publish rule (feature 006, research R5): anything that changes what visitors see needs the area's Publish tick.
 * The actor is the signed-in user of the current request; scripts and scheduled jobs have none and are not checked.
 */
export function assertMayChangeLive(publish: PermissionEnum): void {
    const user = currentAuditContext()?.req?.user;
    if (!user || user.permissions?.includes(publish)) return;
    throw new ForbiddenException('This is on the website, or would be: putting it there, changing it or removing it needs the Publish permission.');
}
