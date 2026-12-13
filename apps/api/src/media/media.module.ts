import { Module } from '@nestjs/common';
import { PrismaModule } from '@/prisma/prisma.module';
import { ResourceModule } from '@/resource/resource.module';
import { MediaController } from './media.controller';
import { MediaService } from './media.service';

@Module({
    imports: [PrismaModule, ResourceModule],
    controllers: [MediaController],
    providers: [MediaService],
})
export class MediaModule {}
