import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ANY_PERMISSIONS_KEY, PERMISSIONS_KEY } from '../decorators/permissions.decorator';
import { PermissionEnum } from '@repo/shared';

@Injectable()
export class PermissionsGuard implements CanActivate {
    constructor(private reflector: Reflector) {}

    async canActivate(context: ExecutionContext): Promise<boolean> {
        const requiredPermissions = this.reflector.getAllAndOverride<PermissionEnum[]>(
            PERMISSIONS_KEY,
            [context.getHandler(), context.getClass()],
        );
        const anyOf = this.reflector.getAllAndOverride<PermissionEnum[]>(ANY_PERMISSIONS_KEY, [context.getHandler(), context.getClass()]);
        if (!requiredPermissions?.length && !anyOf?.length) return true;

        const request = context.switchToHttp().getRequest();
        const userPermissions: PermissionEnum[] = request.user.permissions;
        if (!userPermissions) throw new ForbiddenException('Permissions not found');

        const allHeld = (requiredPermissions ?? []).every((p) => userPermissions.includes(p));
        const anyHeld = !anyOf?.length || anyOf.some((p) => userPermissions.includes(p));
        if (!allHeld || !anyHeld) {
            throw new ForbiddenException('You do not have the required permissions');
        }
        return true;
    }
}
