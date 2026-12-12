import {
    BadRequestException,
    Controller,
    FileTypeValidator,
    ParseFilePipe,
    Post,
    Req,
    UploadedFile,
    UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Throttle } from '@nestjs/throttler';
import { CONTENT_EDIT_PERMISSIONS, endpoint } from '@repo/shared';
import { ProtectedWithAnyPermission } from '@/auth/decorators/auth.decorator';
import { MediaRegistry } from '@/media/media-registry';
import { SizeValidator } from './size.validator';
import { MAX_IMAGE_BYTES, MAX_PDF_BYTES, MAX_VIDEO_BYTES } from './upload-limits';
import { ResourceService } from './resource.service';

// Uploads are bandwidth/CPU-heavy (Sharp compression), so they are limited per address. Every upload route needs a signed-in
// editor, and entering a site's content takes a few hundred pictures.
@Throttle({ default: { limit: 300, ttl: 15 * 60 * 1000 } })
@Controller()
export class ResourceController {
    constructor(
        private readonly resourceService: ResourceService,
        private readonly media: MediaRegistry,
    ) {}

    @ProtectedWithAnyPermission(...CONTENT_EDIT_PERMISSIONS)
    @Post(endpoint.upload.image)
    @UseInterceptors(
        FileInterceptor('image', {
            limits: { fileSize: MAX_IMAGE_BYTES, files: 1 },
            fileFilter: (req, file, cb) => {
                if (/^image\/(jpeg|png|gif|webp|svg\+xml)$/.test(file.mimetype)) {
                    cb(null, true);
                } else {
                    cb(new BadRequestException('Only image files are allowed!'), false);
                }
            },
        }),
    )
    async uploadImage(@UploadedFile() image: Express.Multer.File, @Req() req?: { user?: { id?: string } }) {
        const result = await this.resourceService.uploadImage(image);
        await this.media.register(result, req?.user?.id);
        return { data: result.url, url: result.url, width: result.width, height: result.height };
    }

    @ProtectedWithAnyPermission(...CONTENT_EDIT_PERMISSIONS)
    @Post(endpoint.upload.video)
    @UseInterceptors(FileInterceptor('video', { limits: { fileSize: MAX_VIDEO_BYTES, files: 1 } }))
    async uploadVideo(
        @UploadedFile(
            new ParseFilePipe({
                validators: [
                    new FileTypeValidator({ fileType: /^video\/(mp4|webm|ogg)$/ }),
                    new SizeValidator({ maxSize: MAX_VIDEO_BYTES }),
                ],
                exceptionFactory: () =>
                    new BadRequestException('Only video files (mp4, webm, ogg) are allowed!'),
                fileIsRequired: true,
            }),
        )
        video: Express.Multer.File,
    ) {
        return { data: await this.resourceService.uploadFile(video) };
    }

    @ProtectedWithAnyPermission(...CONTENT_EDIT_PERMISSIONS)
    @Post(endpoint.upload.pdf)
    @UseInterceptors(FileInterceptor('pdf', { limits: { fileSize: MAX_PDF_BYTES, files: 1 } }))
    async uploadPdf(
        @UploadedFile(
            new ParseFilePipe({
                validators: [
                    new FileTypeValidator({ fileType: /^application\/pdf$/ }),
                    new SizeValidator({ maxSize: MAX_PDF_BYTES }),
                ],
                exceptionFactory: () => new BadRequestException('Only PDF files are allowed!'),
                fileIsRequired: true,
            }),
        )
        pdf: Express.Multer.File,
    ) {
        return { data: await this.resourceService.uploadFile(pdf) };
    }
}
