import { BadRequestException, ForbiddenException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import {
    AddUserToAdminPortalModel, CanResetPasswordModel,
    ChangeEmailModel, ChangePasswordModel, ChangeUsernameModel, createRandomOtp, createRandomPassword, createUsername,
    ForgetPasswordModel, PaginationParamsModel, PermissionEnum,
    ResetPasswordModel,
} from '@repo/shared';
import * as bcrypt from 'bcrypt';
import { customEnv } from '@/config/custom-env';
import { EmailService } from '@/email/email.service';
import { PrismaService } from '@/prisma/prisma.service';
import { AuditService } from '@/audit/audit.service';
import { diffAllowed } from '@/audit/audit-redaction';
import { buildPaginationResult } from '@/common/pagination/pagination.util';
import { duplicateNameConflict, releaseNameFromDeleted } from '@/common/unique-names';
import { effectivePermissions, ROLE_GRANT_SELECT, type RoleGrant } from '@/roles/role-permissions';
import { assertCovers } from '@/roles/covers';
import { assertNotLastSuperAdmin } from '@/roles/last-super-admin';
import { adminEmailLanguage } from '@/email/recipient-language';

@Injectable()
export class UsersService {
    private readonly logger = new Logger(UsersService.name);

    constructor(
        private prisma: PrismaService,
        private readonly emailService: EmailService,
        private readonly audit: AuditService,
    ) {}

    /** One user event inside the change's transaction (feature 005): the label is the user's name, never their email. */
    private recordUser(
        tx: Parameters<AuditService['record']>[1],
        action: 'user.create' | 'user.update' | 'user.deactivate' | 'user.delete' | 'user.role',
        user: { id: string; fullName?: string | null; username?: string | null },
        before: Record<string, unknown> | null,
        after: Record<string, unknown> | null,
    ) {
        return this.audit.record(
            { action, targetType: 'user', targetId: user.id, targetLabel: user.fullName || user.username || user.id, changes: diffAllowed('user', before, after) },
            tx,
        );
    }

    /** The role to be given, if the caller may give it. */
    private async assignableRole(actorPermissions: PermissionEnum[], roleId: string) {
        const role = await this.prisma.role.findUnique({ where: { id: roleId } });
        if (!role) throw new BadRequestException('That role no longer exists.');
        const permissions = effectivePermissions(role);
        assertCovers(actorPermissions, permissions, 'You cannot give a role that holds permissions you do not have.');
        return { role, permissions };
    }

    async addUserToAdminPortal(actorPermissions: PermissionEnum[], data: AddUserToAdminPortalModel) {
        const { role, permissions } = await this.assignableRole(actorPermissions, data.roleId);
        // Creating an account is one thing, handing it access another.
        if (permissions.length > 0 && !actorPermissions.includes(PermissionEnum.AdminPortalUsersUpdate)) {
            throw new ForbiddenException('Changing what a user may do needs permission to edit users.');
        }

        // ADM-18: a deleted user's email can be used for a new account (the deleted record keeps a renamed address).
        if (await releaseNameFromDeleted(this.prisma.user as never, 'email', data.email, 100)) {
            throw duplicateNameConflict('email', 'A user with this email already exists');
        }

        const createdPassword = createRandomPassword();
        let username = createUsername(data.fullName);
        while (await this.getByUsername(username, false)) {
            username = createUsername(data.fullName);
        }

        const password = await bcrypt.hash(createdPassword, 10);
        const user = await this.prisma.$transaction(async (tx) => {
            const created = await tx.user.create({
                data: {
                    roleId: role.id,
                    fullName: data.fullName,
                    email: data.email,
                    username,
                    password,
                },
            });
            await this.recordUser(tx, 'user.create', created, null, { fullName: created.fullName, username: created.username, isActive: created.isActive, role: role.nameEn });
            return created;
        });

        const language = adminEmailLanguage(user.adminLanguage);
        const subject = language === 'en' ? 'Welcome to the Admin Portal' : 'مرحبًا بك في لوحة الإدارة';
        this.emailService.sendEmail(user.email, subject, `new-user-to-admin-portal.${language}`, {
            fullName: user.fullName, email: user.email, username: user.username,
            supportEmail: customEnv.SUPPORT_EMAIL,
            loginUrl: customEnv.ADMIN_PORTAL_URL + '/sign-in',
            tempPassword: createdPassword,
        }).catch(err => this.logger.error({ err }, 'Failed to send welcome email'));
    }

    async changePassword(userId: string, data: ChangePasswordModel) {
        const user = await this.getById(userId);
        const isPasswordValid = await this.validatePassword(data.oldPassword, user.password);
        if (!isPasswordValid) throw new BadRequestException('Old password is incorrect');
        if (data.newPassword !== data.passwordConfirmation) throw new BadRequestException('Password confirmation does not match');
        await this.prisma.user.update({ where: { id: userId }, data: { password: await bcrypt.hash(data.newPassword, 10) } });
    }

    /** A personal preference, not a change to the account: it is not audited. */
    async updateLanguage(userId: string, adminLanguage: 'ar' | 'en') {
        await this.getById(userId);
        await this.prisma.user.update({ where: { id: userId }, data: { adminLanguage } });
    }

    async updateFullName(userId: string, fullName: string) {
        await this.getById(userId);
        await this.prisma.$transaction(async (tx) => {
            const before = await tx.user.findUnique({ where: { id: userId } });
            const after = await tx.user.update({ where: { id: userId }, data: { fullName } });
            await this.recordUser(tx, 'user.update', after, before ? { fullName: before.fullName } : null, { fullName });
        });
    }

    async changeUsername(userId: string, data: ChangeUsernameModel) {
        const user = await this.getById(userId);
        const isPasswordValid = await this.validatePassword(data.password, user.password);
        if (!isPasswordValid) throw new BadRequestException('Password is incorrect');
        const existing = await this.getByUsername(data.newUsername, false);
        if (existing && existing.id !== userId) throw new BadRequestException('Username is already taken');
        await this.prisma.$transaction(async (tx) => {
            const before = await tx.user.findUnique({ where: { id: userId } });
            const after = await tx.user.update({ where: { id: userId }, data: { username: data.newUsername } });
            await this.recordUser(tx, 'user.update', after, before ? { username: before.username } : null, { username: after.username });
        });
    }

    async changeEmail(userId: string, data: ChangeEmailModel) {
        const user = await this.getById(userId);
        const isPasswordValid = await this.validatePassword(data.password, user.password);
        if (!isPasswordValid) throw new BadRequestException('Password is incorrect');
        const existing = await this.findByEmail(data.newEmail, false);
        if (existing && existing.id !== userId) throw new BadRequestException('Email is already in use');
        await this.prisma.user.update({ where: { id: userId }, data: { email: data.newEmail } });
    }

    async findByEmail(email: string, withException = true) {
        const user = await this.prisma.user.findUnique({ where: { email } });
        if (!user && withException) throw new NotFoundException('User not found');
        return user;
    }

    async getById(id: string, withException = true) {
        const user = await this.prisma.user.findUnique({ where: { id }, include: { role: ROLE_GRANT_SELECT } });
        if (!user && withException) throw new NotFoundException('User not found');
        return user;
    }

    async getByUsername(username: string, withException = true) {
        const user = await this.prisma.user.findUnique({ where: { username } });
        if (!user && withException) throw new NotFoundException('User not found');
        return user;
    }

    /**
     * A caller may only manage (change the role of, activate or deactivate, delete) a user whose permissions are all
     * ones the caller also holds. Without this, anyone with a single management permission could act on a Super Admin.
     */
    private assertCanManage(actorPermissions: PermissionEnum[], target: { role: RoleGrant | null }): void {
        assertCovers(actorPermissions, effectivePermissions(target.role), 'You cannot manage a user who holds permissions you do not have.');
    }

    /** Gives a user another role. It applies to their next action. */
    async assignRole(actorPermissions: PermissionEnum[], userId: string, roleId: string) {
        const user = await this.getById(userId);
        if (user.isDeleted) throw new NotFoundException('User not found');
        this.assertCanManage(actorPermissions, user);
        const { role } = await this.assignableRole(actorPermissions, roleId);
        if (user.roleId === role.id) return;

        await this.prisma.$transaction(async (tx) => {
            if (user.role?.isSuperAdmin && !role.isSuperAdmin) await assertNotLastSuperAdmin(tx, userId);
            const previous = user.roleId ? await tx.role.findUnique({ where: { id: user.roleId }, select: { nameEn: true } }) : null;
            await tx.user.update({ where: { id: userId }, data: { roleId: role.id } });
            await this.recordUser(tx, 'user.role', user, { role: previous?.nameEn ?? null }, { role: role.nameEn });
        });
    }

    /** Activates or deactivates a user. Deactivating also revokes all of their refresh tokens. */
    async setActive(actorPermissions: PermissionEnum[], userId: string, isActive: boolean) {
        const user = await this.getById(userId);
        if (user.isDeleted) throw new NotFoundException('User not found');
        this.assertCanManage(actorPermissions, user);

        await this.prisma.$transaction(async (tx) => {
            if (!isActive && user.role?.isSuperAdmin) await assertNotLastSuperAdmin(tx, userId);
            await tx.user.update({ where: { id: userId }, data: { isActive } });
            if (!isActive) {
                await tx.refreshToken.updateMany({ where: { userId, revokedAt: null }, data: { revokedAt: new Date() } });
            }
            await this.recordUser(tx, isActive ? 'user.update' : 'user.deactivate', user, { isActive: user.isActive }, { isActive });
        });
        return { message: isActive ? 'User activated.' : 'User deactivated.' };
    }

    /**
     * Active users holding `viewPermission`: who an enquiry or application can be assigned to (ADM-09, ADM-10). Only
     * id and name leave the API.
     */
    async listStaffWith(viewPermission: PermissionEnum): Promise<{ id: string; name: string }[]> {
        const users = await this.prisma.user.findMany({
            where: { isDeleted: false, isActive: true },
            select: { id: true, fullName: true, username: true, role: ROLE_GRANT_SELECT },
            orderBy: { fullName: 'asc' },
        });
        return users
            .filter((user) => effectivePermissions(user.role).includes(viewPermission))
            .map((user) => ({ id: user.id, name: user.fullName || user.username }));
    }

    async deleteUser(actorPermissions: PermissionEnum[], id: string) {
        const target = await this.getById(id);
        if (target.isDeleted) throw new NotFoundException('User not found');
        this.assertCanManage(actorPermissions, target);
        const now = new Date();
        // Deactivate as well as soft-delete, and revoke every refresh token, so the account cannot
        // refresh into a new access token (the AuthGuard also rejects it immediately).
        await this.prisma.$transaction(async (tx) => {
            if (target.role?.isSuperAdmin) await assertNotLastSuperAdmin(tx, id);
            await tx.user.update({ where: { id }, data: { isDeleted: true, isActive: false, deletedAt: now } });
            await tx.refreshToken.updateMany({ where: { userId: id, revokedAt: null }, data: { revokedAt: now } });
            await this.recordUser(tx, 'user.delete', target, null, null);
        });
        return { message: 'User deleted successfully.' };
    }

    async forgetPassword(data: ForgetPasswordModel) {
        const user = await this.findByEmail(data.email, false);
        // Deleted accounts get no OTP (same silent response as an unknown email).
        if (!user || user.isDeleted) return;

        const otp = createRandomOtp(6);
        const expiresAt = new Date(Date.now() + 15 * 60 * 1000);

        await this.prisma.userOtp.create({
            data: { userId: user.id, otp, expiresAt, type: 'forget_password', isUsed: false },
        });

        const language = adminEmailLanguage(user.adminLanguage);
        const subject = language === 'en' ? 'Your password reset code' : 'رمز إعادة تعيين كلمة المرور';
        this.emailService.sendEmail(user.email, subject, `forget-password.${language}`, {
            fullName: user.fullName,
            resetOtp: otp,
            supportEmail: customEnv.SUPPORT_EMAIL,
            resetLink: `${customEnv.ADMIN_PORTAL_URL}/reset-password?email=${encodeURIComponent(user.email)}&otp=${encodeURIComponent(otp)}`,
        }).catch(err => this.logger.error({ err }, 'Failed to send password reset email'));
    }

    /**
     * Whether the code is valid. An unknown or deleted email gets the same plain `false` as a wrong code: the answer
     * must not tell a visitor which emails have accounts (ADM-32).
     */
    async canResetPassword(data: CanResetPasswordModel): Promise<boolean> {
        const user = await this.findByEmail(data.email, false);
        if (!user || user.isDeleted) return false;
        const userOtp = await this.prisma.userOtp.findFirst({
            where: { userId: user.id, otp: data.otp, type: 'forget_password', isUsed: false, expiresAt: { gt: new Date() } },
        });
        return !!userOtp;
    }

    /** Resets the password and returns the user id. An unknown or deleted email fails exactly like a wrong code. */
    async resetPassword(data: ResetPasswordModel): Promise<string> {
        const user = await this.findByEmail(data.email, false);
        if (!user || user.isDeleted) throw new BadRequestException('Invalid or expired OTP');
        const userOtp = await this.prisma.userOtp.findFirst({
            where: { userId: user.id, otp: data.otp, type: 'forget_password', isUsed: false, expiresAt: { gt: new Date() } },
        });
        if (!userOtp) throw new BadRequestException('Invalid or expired OTP');
        if (data.newPassword !== data.passwordConfirmation) throw new BadRequestException('Password confirmation does not match');
        await this.prisma.user.update({ where: { id: user.id }, data: { password: await bcrypt.hash(data.newPassword, 10) } });
        await this.prisma.userOtp.update({ where: { id: userOtp.id }, data: { isUsed: true } });
        return user.id;
    }

    async validatePassword(plainPassword: string, hashedPassword: string): Promise<boolean> {
        return await bcrypt.compare(plainPassword, hashedPassword);
    }

    async getUsers(data: PaginationParamsModel) {
        const { pageNumber = 1, pageSize = 10 } = data;
        const search = data.search?.trim();
        const where: any = { isDeleted: false };
        if (search) {
            where.OR = [
                { fullName: { contains: search } },
                { email: { contains: search } },
            ];
        }
        const [items, total] = await Promise.all([
            this.prisma.user.findMany({
                where, skip: (pageNumber - 1) * pageSize, take: pageSize,
                orderBy: { createdAt: 'desc' },
                select: {
                    id: true, fullName: true, email: true, username: true, isActive: true,
                    role: { select: { id: true, nameAr: true, nameEn: true, isSuperAdmin: true } },
                },
            }),
            this.prisma.user.count({ where }),
        ]);
        return buildPaginationResult(items, total, pageNumber, pageSize);
    }
}
