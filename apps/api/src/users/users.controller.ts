import { CurrentUser } from '@/auth/decorators/current-user.decorator';
import { Protected, ProtectedWithPermissions } from '@/auth/decorators/auth.decorator';
import { BadRequestException, Body, Controller, Delete, ForbiddenException, Get, Param, Post, Put, Query } from '@nestjs/common';
import { ApiBody, ApiQuery } from '@nestjs/swagger';
import {
    AddUserToAdminPortalModel, AddUserToAdminPortalSchema, AdminViewUserModel,
    CurrentUserModel, endpoint, PaginationParamsModel, PaginationParamsSchema,
    PermissionEnum, SetUserActiveModel, SetUserActiveSchema, AssignRoleModel, AssignRoleSchema,
} from '@repo/shared';
import { getZodDto } from '@/common/swagger/zod-dto';
import { UsersService } from './users.service';
import { AuthGuard } from '@/auth/guards/auth.guard';
import { CustomZodValidationPipe } from '@/common/pipes/zod-validation.pipe';

@Controller()
export class UsersController {
    constructor(private readonly usersService: UsersService) {}

    @ApiBody({ type: getZodDto(AddUserToAdminPortalSchema) })
    @ProtectedWithPermissions(PermissionEnum.AdminPortalUsersCreate)
    @Post(endpoint.admin.createUser)
    async addUserToAdminPortal(
        @CurrentUser() currentUser: CurrentUserModel,
        @Body(new CustomZodValidationPipe(AddUserToAdminPortalSchema)) data: AddUserToAdminPortalModel,
    ) {
        await this.usersService.addUserToAdminPortal(currentUser.permissions, data);
        return { message: 'User has been successfully added to the admin portal.' };
    }

    @ApiBody({ type: getZodDto(AssignRoleSchema) })
    @ProtectedWithPermissions(PermissionEnum.AdminPortalUsersUpdate)
    @Put(endpoint.roles.users + '/:id/role')
    async assignRole(
        @CurrentUser() currentUser: CurrentUserModel,
        @Param('id') id: string,
        @Body(new CustomZodValidationPipe(AssignRoleSchema)) data: AssignRoleModel,
    ) {
        if (currentUser.id === id) throw new BadRequestException('You cannot change your own role.');
        await this.usersService.assignRole(currentUser.permissions, id, data.roleId);
        return { message: 'Role saved.' };
    }

    /**
     * Staff an item can be assigned to. `for=leads` needs leads.update and lists users with leads.view;
     * `for=applications` needs applications.update and lists users with applications.view.
     */
    @Protected()
    @Get(endpoint.admin.staff)
    async getAssignableStaff(@CurrentUser() currentUser: CurrentUserModel, @Query('for') area: string) {
        const rules: Record<string, { update: PermissionEnum; view: PermissionEnum }> = {
            leads: { update: PermissionEnum.AdminPortalLeadsUpdate, view: PermissionEnum.AdminPortalLeadsView },
            applications: {
                update: PermissionEnum.AdminPortalApplicationsUpdate,
                view: PermissionEnum.AdminPortalApplicationsView,
            },
        };
        const rule = rules[area];
        if (!rule) throw new BadRequestException('for must be leads or applications');
        if (!(currentUser.permissions ?? []).includes(rule.update)) {
            throw new ForbiddenException('You cannot assign these items');
        }
        return this.usersService.listStaffWith(rule.view);
    }

    @ApiQuery({ type: getZodDto(PaginationParamsSchema) })
    @ProtectedWithPermissions(PermissionEnum.AdminPortalUsersView)
    @Get(endpoint.admin.listUsers)
    async getUsers(@Query(new CustomZodValidationPipe(PaginationParamsSchema)) query: PaginationParamsModel) {
        const data = await this.usersService.getUsers(query);
        const users: AdminViewUserModel[] = data.items.map((item) => ({
            id: item.id, fullName: item.fullName, email: item.email, username: item.username, isActive: item.isActive, role: item.role,
        }));
        return { items: users, totalCount: data.totalCount, pageNumber: data.pageNumber, pageSize: data.pageSize, totalPages: data.totalPages };
    }

    @ProtectedWithPermissions(PermissionEnum.AdminPortalUsersDelete)
    @Delete(endpoint.admin.deleteUser + '/:id')
    async deleteUser(@CurrentUser() currentUser: CurrentUserModel, @Param('id') id: string) {
        if (currentUser.id === id) throw new BadRequestException('You cannot delete your own account.');
        return await this.usersService.deleteUser(currentUser.permissions, id);
    }

    @ApiBody({ type: getZodDto(SetUserActiveSchema) })
    @ProtectedWithPermissions(PermissionEnum.AdminPortalUsersActivate)
    @Post(endpoint.admin.setUserActive + '/:id')
    async setUserActive(
        @CurrentUser() currentUser: CurrentUserModel,
        @Param('id') id: string,
        @Body(new CustomZodValidationPipe(SetUserActiveSchema)) data: SetUserActiveModel,
    ) {
        if (currentUser.id === id) throw new BadRequestException('You cannot change your own active status.');
        return await this.usersService.setActive(currentUser.permissions, id, data.isActive);
    }
}
