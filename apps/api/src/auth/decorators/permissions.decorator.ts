import { SetMetadata } from '@nestjs/common';
import { PermissionEnum } from '@repo/shared';

export const PERMISSIONS_KEY = 'permissions';
export const RequirePermissions = (...permissions: PermissionEnum[]) =>
    SetMetadata(PERMISSIONS_KEY, permissions);

/** Holding one of these is enough (feature 006: uploads are open to anyone who edits any content). */
export const ANY_PERMISSIONS_KEY = 'anyPermissions';
export const RequireAnyPermission = (...permissions: PermissionEnum[]) => SetMetadata(ANY_PERMISSIONS_KEY, permissions);
