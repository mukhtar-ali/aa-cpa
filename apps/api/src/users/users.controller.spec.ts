import { BadRequestException } from '@nestjs/common';
import { PermissionEnum, SetUserActiveSchema, AssignRoleSchema, RoleFormSchema } from '@repo/shared';
import { ROUTE_ARGS_METADATA } from '@nestjs/common/constants';
import { PERMISSIONS_KEY } from '@/auth/decorators/permissions.decorator';
import { CustomZodValidationPipe } from '@/common/pipes/zod-validation.pipe';
import { UsersController } from './users.controller';

describe('UsersController (MUK-464)', () => {
    let usersService: {
        assignRole: jest.Mock;
        setActive: jest.Mock;
        deleteUser: jest.Mock;
        getUsers: jest.Mock;
    };
    let controller: UsersController;
    const caller = {
        id: 'admin-1',
        permissions: [PermissionEnum.AdminPortalRolesUpdate, PermissionEnum.AdminPortalUsersActivate],
    };

    beforeEach(() => {
        usersService = {
            assignRole: jest.fn().mockResolvedValue(undefined),
            setActive: jest.fn().mockResolvedValue({ message: 'User deactivated.' }),
            deleteUser: jest.fn().mockResolvedValue({ message: 'User deleted successfully.' }),
            getUsers: jest.fn(),
        };
        controller = new UsersController(usersService as never);
    });

    describe('assignRole', () => {
        it("passes the CALLER's permissions to the service (not the target's)", async () => {
            await expect(controller.assignRole(caller, 'user-2', { roleId: 'role-1' })).resolves.toEqual({ message: 'Role saved.' });
            expect(usersService.assignRole).toHaveBeenCalledWith(caller.permissions, 'user-2', 'role-1');
        });

        it('refuses to let a user change their own role', async () => {
            await expect(controller.assignRole(caller, 'admin-1', { roleId: 'role-1' })).rejects.toThrow(
                new BadRequestException('You cannot change your own role.'),
            );
            expect(usersService.assignRole).not.toHaveBeenCalled();
        });
    });

    describe('setUserActive', () => {
        it('deactivates another user, passing the caller permissions for the hierarchy check', async () => {
            await expect(controller.setUserActive(caller, 'user-2', { isActive: false })).resolves.toEqual({
                message: 'User deactivated.',
            });
            expect(usersService.setActive).toHaveBeenCalledWith(caller.permissions, 'user-2', false);
        });

        it('refuses to let a user change their own active status (no self-lockout)', async () => {
            await expect(controller.setUserActive(caller, 'admin-1', { isActive: false })).rejects.toThrow(
                new BadRequestException('You cannot change your own active status.'),
            );
            expect(usersService.setActive).not.toHaveBeenCalled();
        });

        it('requires the AdminPortalUsersActivate permission', () => {
            const required = Reflect.getMetadata(PERMISSIONS_KEY, UsersController.prototype.setUserActive);
            expect(required).toEqual([PermissionEnum.AdminPortalUsersActivate]);
        });

        it('validates the body with the shared SetUserActiveSchema', () => {
            const args = Reflect.getMetadata(ROUTE_ARGS_METADATA, UsersController, 'setUserActive') as Record<
                string,
                { pipes: unknown[] }
            >;
            const bodyPipes = Object.entries(args).find(([key]) => key.startsWith('3:'))?.[1].pipes ?? [];
            const zodPipe = bodyPipes.find((p) => p instanceof CustomZodValidationPipe) as unknown as { schema: unknown };
            expect(zodPipe.schema).toBe(SetUserActiveSchema);
            expect(SetUserActiveSchema.safeParse({ isActive: 'yes' }).success).toBe(false);
            expect(SetUserActiveSchema.safeParse({}).success).toBe(false);
            expect(SetUserActiveSchema.safeParse({ isActive: true }).success).toBe(true);
        });
    });

    describe('deleteUser', () => {
        it('passes the caller permissions to the service and still blocks self-deletion', async () => {
            await controller.deleteUser(caller, 'user-2');
            expect(usersService.deleteUser).toHaveBeenCalledWith(caller.permissions, 'user-2');
            await expect(controller.deleteUser(caller, 'admin-1')).rejects.toThrow(BadRequestException);
        });
    });

    describe('getUsers', () => {
        it('includes isActive in each listed user', async () => {
            usersService.getUsers.mockResolvedValue({
                items: [{ id: 'u1', fullName: 'A', email: 'a@x.co', username: 'a', isActive: false, password: 'must-not-leak' }],
                totalCount: 1,
                pageNumber: 1,
                pageSize: 10,
                totalPages: 1,
            });
            const result = await controller.getUsers({ pageNumber: 1, pageSize: 10 } as never);
            expect(result.items).toEqual([{ id: 'u1', fullName: 'A', email: 'a@x.co', username: 'a', isActive: false }]);
        });
    });

    describe('role payload validation (shared schemas)', () => {
        it('accepts real permissions only, and needs a role to assign', () => {
            const role = { nameAr: 'محرر', nameEn: 'Editor', permissions: [PermissionEnum.AdminPortalUsersView] };
            expect(RoleFormSchema.safeParse(role).success).toBe(true);
            expect(RoleFormSchema.safeParse({ ...role, permissions: ['root', 'admin.*'] }).success).toBe(false);
            expect(AssignRoleSchema.safeParse({ roleId: '' }).success).toBe(false);
        });
    });
});
