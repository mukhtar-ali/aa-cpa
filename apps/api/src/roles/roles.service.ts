import { ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, Role } from '@prisma/client';
import { PermissionEnum, RoleDetailModel, RoleFormModel, RoleViewModel, UpdateRoleModel, withRequiredViews } from '@repo/shared';
import { PrismaService } from '@/prisma/prisma.service';
import { AuditService } from '@/audit/audit.service';
import { diffAllowed } from '@/audit/audit-redaction';
import { duplicateNameConflict } from '@/common/unique-names';
import { assertCovers, covers } from './covers';
import { effectivePermissions } from './role-permissions';
import { roleForPermissions } from './role-store';

export interface RoleActor {
    permissions: PermissionEnum[];
    roleId?: string | null;
}

const auditable = (role: Role) => ({
    nameAr: role.nameAr,
    nameEn: role.nameEn,
    description: role.description,
    permissions: effectivePermissions(role),
});

@Injectable()
export class RolesService {
    constructor(
        private readonly prisma: PrismaService,
        private readonly audit: AuditService,
    ) {}

    private view(role: Role & { _count: { users: number } }, actor: RoleActor): RoleViewModel {
        const permissions = effectivePermissions(role);
        const assignable = covers(actor.permissions, permissions);
        return {
            id: role.id,
            nameAr: role.nameAr,
            nameEn: role.nameEn,
            description: role.description,
            isSuperAdmin: role.isSuperAdmin,
            permissions,
            version: role.version,
            userCount: role._count.users,
            assignable,
            editable: assignable && !role.isSuperAdmin && role.id !== actor.roleId,
        };
    }

    private readonly userCount = { _count: { select: { users: { where: { isDeleted: false } } } } } satisfies Prisma.RoleInclude;

    async list(actor: RoleActor): Promise<RoleViewModel[]> {
        const roles = await this.prisma.role.findMany({ include: this.userCount, orderBy: [{ isSuperAdmin: 'desc' }, { createdAt: 'asc' }] });
        return roles.map((role) => this.view(role, actor));
    }

    async get(actor: RoleActor, id: string): Promise<RoleDetailModel> {
        const role = await this.prisma.role.findUnique({
            where: { id },
            include: {
                ...this.userCount,
                users: { where: { isDeleted: false }, select: { id: true, fullName: true, username: true }, orderBy: { fullName: 'asc' } },
            },
        });
        if (!role) throw new NotFoundException('Role not found');
        return { ...this.view(role, actor), users: role.users.map((user) => ({ id: user.id, name: user.fullName || user.username })) };
    }

    private async assertFreeNames(tx: Prisma.TransactionClient, data: RoleFormModel, ownId?: string) {
        for (const field of ['nameAr', 'nameEn'] as const) {
            const holder = await tx.role.findFirst({ where: { [field]: data[field] }, select: { id: true } });
            if (holder && holder.id !== ownId) throw duplicateNameConflict(field, 'A role with this name already exists');
        }
    }

    private fields(data: RoleFormModel) {
        return { nameAr: data.nameAr, nameEn: data.nameEn, description: data.description || null, permissions: withRequiredViews(data.permissions) };
    }

    async create(actor: RoleActor, data: RoleFormModel): Promise<{ id: string }> {
        const fields = this.fields(data);
        assertCovers(actor.permissions, fields.permissions, 'A role cannot grant permissions you do not hold.');
        return this.prisma.$transaction(async (tx) => {
            await this.assertFreeNames(tx, data);
            const role = await tx.role.create({ data: fields });
            await this.audit.record(
                { action: 'role.create', targetType: 'role', targetId: role.id, targetLabel: role.nameEn, changes: diffAllowed('role', null, auditable(role)) },
                tx,
            );
            return { id: role.id };
        });
    }

    /** The role, if the actor may change or delete it. */
    private async changeable(tx: Prisma.TransactionClient, actor: RoleActor, id: string): Promise<Role> {
        const role = await tx.role.findUnique({ where: { id } });
        if (!role) throw new NotFoundException('Role not found');
        if (role.isSuperAdmin) throw new ForbiddenException('The Super Admin role cannot be changed.');
        if (role.id === actor.roleId) throw new ForbiddenException('You cannot change your own role.');
        assertCovers(actor.permissions, effectivePermissions(role), 'This role holds permissions you do not have.');
        return role;
    }

    private stale() {
        return new ConflictException('Someone else changed this role. Open it again and make your change.');
    }

    async update(actor: RoleActor, id: string, data: UpdateRoleModel): Promise<void> {
        const fields = this.fields(data);
        await this.prisma.$transaction(async (tx) => {
            const before = await this.changeable(tx, actor, id);
            assertCovers(actor.permissions, fields.permissions, 'A role cannot grant permissions you do not hold.');
            await this.assertFreeNames(tx, data, id);
            const { count } = await tx.role.updateMany({ where: { id, version: data.version }, data: { ...fields, version: { increment: 1 } } });
            if (count === 0) throw this.stale();
            const changes = diffAllowed('role', auditable(before), { ...fields });
            await this.audit.record({ action: 'role.update', targetType: 'role', targetId: id, targetLabel: fields.nameEn, changes }, tx);
        });
    }

    async delete(actor: RoleActor, id: string): Promise<void> {
        await this.prisma.$transaction(async (tx) => {
            const role = await this.changeable(tx, actor, id);
            const holders = await tx.user.findMany({ where: { roleId: id, isDeleted: false }, select: { fullName: true, username: true } });
            if (holders.length > 0) {
                const names = holders.map((user) => user.fullName || user.username).join(', ');
                throw new ConflictException(`Give these users another role first: ${names}`);
            }
            // Deleted accounts keep a role reference; move them to the empty one.
            if ((await tx.user.count({ where: { roleId: id } })) > 0) {
                const empty = await roleForPermissions(tx, []);
                await tx.user.updateMany({ where: { roleId: id }, data: { roleId: empty.id === id ? null : empty.id } });
            }
            await tx.role.delete({ where: { id } });
            await this.audit.record(
                { action: 'role.delete', targetType: 'role', targetId: id, targetLabel: role.nameEn, changes: diffAllowed('role', auditable(role), null) },
                tx,
            );
        });
    }
}
