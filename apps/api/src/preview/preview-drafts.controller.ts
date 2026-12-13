import { BadRequestException, Body, Controller, ForbiddenException, Post, Req } from '@nestjs/common';
import { isPreviewableSection, PreviewDraftRequestSchema } from '@repo/shared';
import { Protected } from '@/auth/decorators/auth.decorator';
import { canPreviewSection } from '@/section/section-permissions';
import { PreviewDraftsService } from './preview-drafts.service';

@Controller('api/admin/preview-drafts')
export class PreviewDraftsController {
    constructor(private readonly drafts: PreviewDraftsService) {}

    /** Takes the right to edit the section; saving it also takes Publish. */
    @Post()
    @Protected()
    create(@Body() body: unknown, @Req() req: { user: { id: string; permissions?: string[] } }) {
        const parsed = PreviewDraftRequestSchema.safeParse(body);
        if (!parsed.success) {
            throw new BadRequestException({ message: 'Invalid preview request', errors: parsed.error.issues });
        }
        const { sectionType, data, lang } = parsed.data;
        // A section without a page is a bad request (the service says so) whoever asks.
        if (isPreviewableSection(sectionType) && !canPreviewSection(sectionType, req.user.permissions ?? [])) {
            throw new ForbiddenException('You do not have the required permissions');
        }
        return this.drafts.create(sectionType, data, lang, req.user.id);
    }
}
