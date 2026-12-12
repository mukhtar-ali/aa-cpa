import { BadRequestException, Body, Controller, Post, Req } from '@nestjs/common';
import { PermissionEnum, PreviewDraftRequestSchema } from '@repo/shared';
import { ProtectedWithPermissions } from '@/auth/decorators/auth.decorator';
import { PreviewDraftsService } from './preview-drafts.service';

@Controller('api/admin/preview-drafts')
export class PreviewDraftsController {
    constructor(private readonly drafts: PreviewDraftsService) {}

    /** Previewable sections are all site content. */
    @Post()
    @ProtectedWithPermissions(PermissionEnum.AdminPortalSiteContentUpdate)
    create(@Body() body: unknown, @Req() req: { user: { id: string } }) {
        const parsed = PreviewDraftRequestSchema.safeParse(body);
        if (!parsed.success) {
            throw new BadRequestException({ message: 'Invalid preview request', errors: parsed.error.issues });
        }
        const { sectionType, data, lang } = parsed.data;
        return this.drafts.create(sectionType, data, lang, req.user.id);
    }
}
