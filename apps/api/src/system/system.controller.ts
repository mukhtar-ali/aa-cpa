import { Body, Controller, Get, Header, HttpCode, Post, Put, Query, Req } from '@nestjs/common';
import { endpoint, MaintenanceSettingsSchema, PermissionEnum, type MaintenanceSettingsModel } from '@repo/shared';
import { ProtectedWithPermissions } from '@/auth/decorators/auth.decorator';
import { Public } from '@/auth/decorators/public.decorator';
import { CustomZodValidationPipe } from '@/common/pipes/zod-validation.pipe';
import { SystemService } from './system.service';

/** Maintenance mode and "Refresh public site" (feature 005, Story 4). */
@Controller()
export class SystemController {
    constructor(private readonly system: SystemService) {}

    @ProtectedWithPermissions(PermissionEnum.AdminPortalSystemControl)
    @Get(endpoint.adminSystem.settings)
    getSettings() {
        return this.system.getSettings();
    }

    @ProtectedWithPermissions(PermissionEnum.AdminPortalSystemControl)
    @Put(endpoint.adminSystem.maintenance)
    updateMaintenance(
        @Body(new CustomZodValidationPipe(MaintenanceSettingsSchema)) body: MaintenanceSettingsModel,
        @Req() req: { user: { id: string } },
    ) {
        return this.system.updateMaintenance(body, req.user.id);
    }

    @ProtectedWithPermissions(PermissionEnum.AdminPortalSystemControl)
    @Post(endpoint.adminSystem.refresh)
    @HttpCode(200)
    refresh() {
        return this.system.refreshSite();
    }

    /** Asked by the website on every visit (cached there for half a minute), so it must never be cached on the way. */
    @Public()
    @Header('Cache-Control', 'no-store')
    @Get(endpoint.site.maintenance)
    getPublic(@Query('lang') lang?: string) {
        return this.system.getPublicMaintenance(lang === 'en' ? 'en' : 'ar');
    }
}
