import { ALL_PERMISSIONS, PermissionEnum } from '@repo/shared';

export interface RoleGrant {
    isSuperAdmin: boolean;
    permissions: unknown;
}

/** The select that `effectivePermissions` needs. */
export const ROLE_GRANT_SELECT = { select: { isSuperAdmin: true, permissions: true } } as const;

/**
 * What a user may do, from their role (feature 006). Super Admin holds the whole catalogue as it is in this release, so a
 * permission added later is theirs at once. A user without a role may do nothing.
 */
export function effectivePermissions(role: RoleGrant | null | undefined): PermissionEnum[] {
    if (!role) return [];
    if (role.isSuperAdmin) return [...ALL_PERMISSIONS];
    const stored = Array.isArray(role.permissions) ? role.permissions : [];
    return ALL_PERMISSIONS.filter((permission) => stored.includes(permission));
}
