import { Module } from '@nestjs/common';
import { MediaRegistry } from '@/media/media-registry';
import { PrismaModule } from '@/prisma/prisma.module';
import { LocalFilesController } from './local-files.controller';
import { ResourceController } from './resource.controller';
import { ResourceService } from './resource.service';

@Module({
    imports: [PrismaModule],
    controllers: [ResourceController, LocalFilesController],
    providers: [ResourceService, MediaRegistry],
    exports: [ResourceService],
})
export class ResourceModule {}
