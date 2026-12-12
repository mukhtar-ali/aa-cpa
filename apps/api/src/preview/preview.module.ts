import { Global, Module } from '@nestjs/common';
import { PreviewController } from './preview.controller';
import { PreviewService } from './preview.service';
import { PreviewDraftsController } from './preview-drafts.controller';
import { PreviewDraftsService } from './preview-drafts.service';

@Global()
@Module({
    controllers: [PreviewController, PreviewDraftsController],
    providers: [PreviewService, PreviewDraftsService],
    exports: [PreviewService],
})
export class PreviewModule {}
