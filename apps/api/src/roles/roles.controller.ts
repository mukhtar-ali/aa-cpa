import { Body, Controller, Delete, Get, Param, Post, Put } from '@nestjs/common';
import { ApiBody } from '@nestjs/swagger';
import {
    CurrentUserModel, endpoint, PermissionEnum, RoleFormModel, RoleFormSchema, UpdateRoleModel, UpdateRoleSchema,
} from '@repo/shared';
import { ProtectedWithAnyPermission, ProtectedWithPermissions } from '@/auth/decorators/auth.decorator';
import { CurrentUser } from '@/auth/decorators/current-user.decorator';
import { getZodDto } from '@/common/swagger/zod-dto';
import { CustomZodValidationPipe } from '@/common/pipes/zod-validation.pipe';
import { RolesService } from './roles.service';

@Controller(endpoint.roles.base)
export class RolesController {
    constructor(private readonly rolesService: RolesService) {}

    /** Also open to whoever adds users or changes their role: they choose from this list. */
    @Get()
    @ProtectedWithAnyPermission(PermissionEnum.AdminPortalRolesView, PermissionEnum.AdminPortalUsersCreate, PermissionEnum.AdminPortalUsersUpdate)
    list(@CurrentUser() user: CurrentUserModel) {
        return this.rolesService.list(user);
    }

    @Get(':id')
    @ProtectedWithPermissions(PermissionEnum.AdminPortalRolesView)
    get(@CurrentUser() user: CurrentUserModel, @Param('id') id: string) {
        return this.rolesService.get(user, id);
    }

    @Post()
    @ApiBody({ type: getZodDto(RoleFormSchema) })
    @ProtectedWithPermissions(PermissionEnum.AdminPortalRolesCreate)
    create(@CurrentUser() user: CurrentUserModel, @Body(new CustomZodValidationPipe(RoleFormSchema)) data: RoleFormModel) {
        return this.rolesService.create(user, data);
    }

    @Put(':id')
    @ApiBody({ type: getZodDto(UpdateRoleSchema) })
    @ProtectedWithPermissions(PermissionEnum.AdminPortalRolesUpdate)
    async update(
        @CurrentUser() user: CurrentUserModel,
        @Param('id') id: string,
        @Body(new CustomZodValidationPipe(UpdateRoleSchema)) data: UpdateRoleModel,
    ) {
        await this.rolesService.update(user, id, data);
        return { message: 'Role saved.' };
    }

    @Delete(':id')
    @ProtectedWithPermissions(PermissionEnum.AdminPortalRolesDelete)
    async delete(@CurrentUser() user: CurrentUserModel, @Param('id') id: string) {
        await this.rolesService.delete(user, id);
        return { message: 'Role deleted.' };
    }
}
