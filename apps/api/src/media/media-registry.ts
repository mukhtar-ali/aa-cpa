import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '@/prisma/prisma.service';
import { ResourceService, type ImageUploadResult } from '@/resource/resource.service';
import { addAsset } from './media-library';

/** Puts each new public image into the library (feature 005, FR-031). Private uploads never come here. */
@Injectable()
export class MediaRegistry {
    private readonly logger = new Logger(MediaRegistry.name);

    constructor(
        private readonly prisma: PrismaService,
        private readonly resource: ResourceService,
    ) {}

    async register(image: ImageUploadResult, uploadedById?: string): Promise<void> {
        try {
            await addAsset(this.prisma, this.resource, { ...image, uploadedById });
        } catch (error) {
            // The file is stored and the editor can use it: the backfill adds it later if this failed.
            this.logger.error(`Could not add ${image.url} to the media library: ${(error as Error).message}`);
        }
    }
}
