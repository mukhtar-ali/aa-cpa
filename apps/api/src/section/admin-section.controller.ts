import {
    BadRequestException,
    Body,
    Controller,
    ForbiddenException,
    Get,
    NotFoundException,
    Param,
    Put,
    Req,
} from '@nestjs/common';
import { PermissionEnum, SectionType } from '@repo/shared';
import { ProtectedWithPermissions } from '@/auth/decorators/auth.decorator';
import { SectionService } from './section.service';
import { hasSectionSchema, validateSectionData } from './section-registry';
import { normalizeSectionData } from './normalize-section';

const SETTINGS_TYPES: string[] = [SectionType.NotificationSettings, SectionType.SpamSettings];

@Controller('api/admin/sections')
export class AdminSectionController {
    constructor(private readonly sectionService: SectionService) {}

    @Get(':type')
    @ProtectedWithPermissions(
        PermissionEnum.AdminPortalSiteContentView,
        PermissionEnum.AdminPortalManageContent,
        PermissionEnum.AdminPortalEstimatorUpdate,
        PermissionEnum.AdminPortalSettingsNotifications,
    )
    async getSection(@Param('type') type: string, @Req() req?: any) {
        // Only the content this editor edits. Other stored settings (the mail server and its password) have their own guarded
        // routes and must not be readable here with a view permission.
        if (!hasSectionSchema(type)) throw new NotFoundException(`Unknown section type '${type}'`);
        // Notification addresses and the bot check are settings: reading them takes the same permission as changing them.
        if (SETTINGS_TYPES.includes(type) && req?.user?.permissions) {
            this.assertPermissionForType(type, req.user.permissions);
        }
        return normalizeSectionData(type, await this.sectionService.getSection(type));
    }

    @Put(':type')
    @ProtectedWithPermissions(
        PermissionEnum.AdminPortalSiteContentUpdate,
        PermissionEnum.AdminPortalManageContent,
        PermissionEnum.AdminPortalEstimatorUpdate,
        PermissionEnum.AdminPortalSettingsNotifications,
    )
    async updateSection(
        @Param('type') type: string,
        @Body() body: unknown,
        @Req() req?: any,
    ) {
        if (req?.user?.permissions) {
            this.assertPermissionForType(type, req.user.permissions);
        }

        const validatedData = validateSectionData(type, body);
        return this.sectionService.updateSection(type, validatedData);
    }

    private assertPermissionForType(type: string, userPermissions: string[]) {
        const has = (p: string) =>
            userPermissions.includes(p) ||
            userPermissions.includes(PermissionEnum.AdminPortalManageContent);

        if (type === SectionType.EstimatorConfig) {
            if (!has(PermissionEnum.AdminPortalEstimatorUpdate)) {
                throw new ForbiddenException('Missing estimator.update permission');
            }
        } else if (
            type === SectionType.NotificationSettings ||
            type === SectionType.SpamSettings
        ) {
            if (!has(PermissionEnum.AdminPortalSettingsNotifications)) {
                throw new ForbiddenException('Missing settings.notifications permission');
            }
        } else {
            if (!has(PermissionEnum.AdminPortalSiteContentUpdate)) {
                throw new ForbiddenException('Missing site_content.update permission');
            }
        }
    }
}
