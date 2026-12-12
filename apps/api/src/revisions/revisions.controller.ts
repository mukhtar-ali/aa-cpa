import { Controller, ForbiddenException, Get, HttpCode, HttpStatus, NotFoundException, Param, Post, Req } from '@nestjs/common';
import { endpoint, isRevisionedSection } from '@repo/shared';
import { Protected } from '@/auth/decorators/auth.decorator';
import { canPreviewSection, canWriteSection } from '@/section/section-permissions';
import { RevisionsService } from './revisions.service';

type AuthedRequest = { user?: { permissions?: string[] } };

/** Which permission is needed depends on the content, as for saving it (`section-permissions.ts`). */
function check(entityKey: string, req: AuthedRequest, allowed: typeof canWriteSection) {
    if (!isRevisionedSection(entityKey)) throw new NotFoundException('This content has no history');
    if (!allowed(entityKey, req?.user?.permissions ?? [])) throw new ForbiddenException('You do not have the required permissions');
}

@Controller()
export class RevisionsController {
    constructor(private readonly revisions: RevisionsService) {}

    // Reading the history takes edit permission; restoring takes what saving takes.
    @Get(endpoint.adminRevisions.list(':entityKey'))
    @Protected()
    list(@Param('entityKey') entityKey: string, @Req() req: AuthedRequest) {
        check(entityKey, req, canPreviewSection);
        return this.revisions.list(entityKey);
    }

    @Get(endpoint.adminRevisions.getById(':entityKey', ':id'))
    @Protected()
    get(@Param('entityKey') entityKey: string, @Param('id') id: string, @Req() req: AuthedRequest) {
        check(entityKey, req, canPreviewSection);
        return this.revisions.get(entityKey, id);
    }

    @Post(endpoint.adminRevisions.restore(':entityKey', ':id'))
    @Protected()
    @HttpCode(HttpStatus.OK)
    restore(@Param('entityKey') entityKey: string, @Param('id') id: string, @Req() req: AuthedRequest) {
        check(entityKey, req, canWriteSection);
        return this.revisions.restore(entityKey, id);
    }
}
