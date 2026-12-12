import { z } from 'zod';
import { PermissionEnum } from '../enums/premissions.enum';

const roleName = z.string().trim().min(2, 'At least 2 characters').max(80, 'At most 80 characters');

/** A role as the admin edits it (feature 006). The server adds View to any other action of the same area. */
export const RoleFormSchema = z.object({
    nameAr: roleName,
    nameEn: roleName,
    description: z.string().trim().max(300, 'At most 300 characters').optional(),
    permissions: z.array(z.nativeEnum(PermissionEnum)).max(Object.values(PermissionEnum).length),
});

/** `version` is the one that was opened: a save over someone else's change is refused. */
export const UpdateRoleSchema = RoleFormSchema.extend({ version: z.number().int().min(1) });

export const AssignRoleSchema = z.object({ roleId: z.string().min(1, 'Choose a role') });

export type RoleFormModel = z.infer<typeof RoleFormSchema>;
export type UpdateRoleModel = z.infer<typeof UpdateRoleSchema>;
export type AssignRoleModel = z.infer<typeof AssignRoleSchema>;

export interface RoleViewModel {
    id: string;
    nameAr: string;
    nameEn: string;
    description: string | null;
    isSuperAdmin: boolean;
    /** What the role grants; the whole catalogue for Super Admin. */
    permissions: PermissionEnum[];
    version: number;
    userCount: number;
    /** The caller holds everything the role grants, so they may give it to someone. */
    assignable: boolean;
    /** The caller may also change or delete it: not Super Admin and not their own role. */
    editable: boolean;
}

export interface RoleDetailModel extends RoleViewModel {
    users: { id: string; name: string }[];
}
