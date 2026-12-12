import { BadRequestException, Body, Controller, ForbiddenException, Post, Req } from '@nestjs/common';
import { PermissionEnum } from '@repo/shared';
import { z } from 'zod';
import { ProtectedWithAnyPermission } from '@/auth/decorators/auth.decorator';
import { PreviewService } from './preview.service';

const PreviewTokenRequestSchema = z.object({
    kind: z.enum(['page', 'service', 'sector', 'article', 'job']),
    key: z.string().min(1, 'Preview key is required'),
});

const PREVIEW_PERMISSION = {
    page: PermissionEnum.AdminPortalPagesUpdate,
    service: PermissionEnum.AdminPortalServicesUpdate,
    sector: PermissionEnum.AdminPortalSectorsUpdate,
    article: PermissionEnum.AdminPortalNewsUpdate,
    job: PermissionEnum.AdminPortalCareersUpdate,
} as const;

@Controller('api/preview')
export class PreviewController {
    constructor(private readonly previewService: PreviewService) {}

    @Post('token')
    // Refused before the body is read to someone who edits no content at all; the kind is checked below.
    @ProtectedWithAnyPermission(...Object.values(PREVIEW_PERMISSION))
    issueToken(@Body() body: unknown, @Req() req: { user?: { permissions?: string[] } }) {
        const parsed = PreviewTokenRequestSchema.safeParse(body);
        if (!parsed.success) {
            throw new BadRequestException({
                message: 'Invalid preview token request',
                errors: parsed.error.issues,
            });
        }
        // A preview shows unpublished content, so it takes the right to edit that kind of content.
        if (!(req.user?.permissions ?? []).includes(PREVIEW_PERMISSION[parsed.data.kind])) {
            throw new ForbiddenException('You do not have the required permissions');
        }
        return this.previewService.issueToken(parsed.data);
    }
}
