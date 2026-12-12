import { ForbiddenException } from '@nestjs/common';
import { PermissionEnum } from '@repo/shared';

/** Nobody hands out, changes or manages more than they hold themselves (feature 006, FR-005). */
export const covers = (actor: readonly PermissionEnum[], permissions: readonly PermissionEnum[]) =>
    permissions.every((permission) => actor.includes(permission));

export function assertCovers(actor: readonly PermissionEnum[], permissions: readonly PermissionEnum[], message: string) {
    if (!covers(actor, permissions)) throw new ForbiddenException(message);
}
