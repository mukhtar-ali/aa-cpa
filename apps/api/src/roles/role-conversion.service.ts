import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '@/prisma/prisma.service';
import { AuditService } from '@/audit/audit.service';
import { isFullHolder, mapLegacyPermissions } from './role-mapping';
import { roleForPermissions, superAdminRole } from './role-store';

/**
 * Gives every user who has no role one that allows exactly what their old permissions did (feature 006, research R3).
 * `main.ts` runs it before the API accepts requests, so nobody is ever without access. A second run finds nobody.
 */
@Injectable()
export class RoleConversionService {
    private readonly logger = new Logger(RoleConversionService.name);

    constructor(
        private readonly prisma: PrismaService,
        private readonly audit: AuditService,
    ) {}

    /** Returns how many users were given a role. */
    async convert(): Promise<number> {
        const users = await this.prisma.user.findMany({
            where: { roleId: null },
            select: { id: true, fullName: true, username: true, permissions: true },
            orderBy: { createdAt: 'asc' },
        });
        if (users.length === 0) return 0;

        await this.prisma.$transaction(
            async (tx) => {
                await superAdminRole(tx);
                for (const user of users) {
                    const held = Array.isArray(user.permissions) ? (user.permissions as string[]) : [];
                    const role = isFullHolder(held) ? await superAdminRole(tx) : await roleForPermissions(tx, mapLegacyPermissions(held));
                    await tx.user.update({ where: { id: user.id }, data: { roleId: role.id } });
                    await this.audit.record(
                        {
                            action: 'user.role',
                            targetType: 'user',
                            targetId: user.id,
                            targetLabel: user.fullName || user.username,
                            changes: { role: { from: null, to: role.nameEn } },
                            actor: { id: null, name: 'System', kind: 'system' },
                        },
                        tx,
                    );
                    this.logger.log(`Role "${role.nameEn}" given to user ${user.id} (${user.username})`);
                }
            },
            { timeout: 60_000 },
        );

        const superAdmins = await this.prisma.user.count({ where: { isDeleted: false, isActive: true, role: { isSuperAdmin: true } } });
        if (superAdmins === 0) this.logger.error('No active user is Super Admin. Run the seed to restore one.');
        return users.length;
    }
}
