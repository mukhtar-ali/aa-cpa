import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Patch, Query } from '@nestjs/common';
import { CONTENT_EDIT_PERMISSIONS, endpoint, MediaQuerySchema, PermissionEnum, type MediaQueryModel } from '@repo/shared';
import { ProtectedWithAnyPermission, ProtectedWithPermissions } from '@/auth/decorators/auth.decorator';
import { CustomZodValidationPipe } from '@/common/pipes/zod-validation.pipe';
import { MediaService } from './media.service';

@Controller()
export class MediaController {
    constructor(private readonly media: MediaService) {}

    // Reading is also open to editors: every image field offers "Choose from library".
    @ProtectedWithAnyPermission(PermissionEnum.AdminPortalMediaView, ...CONTENT_EDIT_PERMISSIONS)
    @Get(endpoint.adminMedia.list)
    list(@Query(new CustomZodValidationPipe(MediaQuerySchema)) query: MediaQueryModel) {
        return this.media.list(query);
    }

    @ProtectedWithAnyPermission(PermissionEnum.AdminPortalMediaView, ...CONTENT_EDIT_PERMISSIONS)
    @Get(endpoint.adminMedia.getById(':id'))
    get(@Param('id') id: string) {
        return this.media.get(id);
    }

    @ProtectedWithPermissions(PermissionEnum.AdminPortalMediaUpdate)
    @Patch(endpoint.adminMedia.update(':id'))
    updateAlt(@Param('id') id: string, @Body() body: unknown) {
        return this.media.updateAlt(id, body);
    }

    @ProtectedWithPermissions(PermissionEnum.AdminPortalMediaDelete)
    @Delete(endpoint.adminMedia.delete(':id'))
    @HttpCode(HttpStatus.NO_CONTENT)
    async remove(@Param('id') id: string) {
        await this.media.remove(id);
    }
}
