import { BadRequestException } from '@nestjs/common';
import type { PermissionEnum } from '@repo/shared';
import { effectivePermissions, ROLE_GRANT_SELECT, type RoleGrant } from '@/roles/role-permissions';

interface UserFinder {
    findUnique(args: {
        where: { id: string };
        select: { id: true; isActive: true; isDeleted: true; role: typeof ROLE_GRANT_SELECT };
    }): Promise<{ id: string; isActive: boolean; isDeleted: boolean; role: RoleGrant | null } | null>;
}

/**
 * An enquiry or application may only be assigned to an active user who can see it (ADM-09, ADM-10). Without this an
 * unknown id failed in the database (500) and anyone could be handed an item they cannot open. `null` unassigns.
 */
export async function assertAssignable(users: UserFinder, assignedToId: string | null | undefined, viewPermission: PermissionEnum) {
    if (assignedToId === undefined || assignedToId === null) return;
    const user = await users.findUnique({
        where: { id: assignedToId },
        select: { id: true, isActive: true, isDeleted: true, role: ROLE_GRANT_SELECT },
    });
    const canView = effectivePermissions(user?.role).includes(viewPermission);
    if (!user || user.isDeleted || !user.isActive || !canView) {
        throw new BadRequestException({
            statusCode: 400,
            message: 'Choose an active staff member who can see this item',
            errors: [{ field: 'assignedToId', message: 'Choose an active staff member who can see this item', code: 'invalid_assignee' }],
        });
    }
}

/** Names for the authors of notes, keyed by user id (notes store only the id). */
export async function noteAuthorNames(
    users: { findMany(args: { where: { id: { in: string[] } }; select: { id: true; fullName: true; username: true } }): Promise<{ id: string; fullName: string; username: string }[]> },
    notes: { authorId?: string }[],
): Promise<Record<string, string>> {
    const ids = [...new Set(notes.map((n) => n.authorId).filter((id): id is string => Boolean(id)))];
    if (ids.length === 0) return {};
    const rows = await users.findMany({ where: { id: { in: ids } }, select: { id: true, fullName: true, username: true } });
    return Object.fromEntries(rows.map((u) => [u.id, u.fullName || u.username]));
}
