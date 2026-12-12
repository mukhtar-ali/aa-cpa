import { Body, Controller, ForbiddenException, Get, NotFoundException, Param, Put, Req } from '@nestjs/common';
import { Protected } from '@/auth/decorators/auth.decorator';
import { SectionService } from './section.service';
import { hasSectionSchema, validateSectionData } from './section-registry';
import { normalizeSectionData } from './normalize-section';
import { canReadSection, canWriteSection } from './section-permissions';

type AuthedRequest = { user?: { permissions?: string[] } };

/** Signed in here; which permission is needed depends on the section type (`section-permissions.ts`). */
@Controller('api/admin/sections')
export class AdminSectionController {
    constructor(private readonly sectionService: SectionService) {}

    @Get(':type')
    @Protected()
    async getSection(@Param('type') type: string, @Req() req: AuthedRequest) {
        // Only the content this editor edits. Other stored settings (the mail server and its password) have their own guarded
        // routes and must not be readable here with a view permission.
        if (!hasSectionSchema(type)) throw new NotFoundException(`Unknown section type '${type}'`);
        if (!canReadSection(type, req?.user?.permissions ?? [])) throw new ForbiddenException('You do not have the required permissions');
        return normalizeSectionData(type, await this.sectionService.getSection(type));
    }

    @Put(':type')
    @Protected()
    async updateSection(@Param('type') type: string, @Body() body: unknown, @Req() req: AuthedRequest) {
        if (!canWriteSection(type, req?.user?.permissions ?? [])) throw new ForbiddenException('You do not have the required permissions');
        const validatedData = validateSectionData(type, body);
        return this.sectionService.updateSection(type, validatedData);
    }
}
