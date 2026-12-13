import { Module } from '@nestjs/common';
import { PrismaModule } from '@/prisma/prisma.module';
import { ResourceModule } from '@/resource/resource.module';
import { SectionModule } from '@/section/section.module';
import { RevisionsController } from './revisions.controller';
import { RevisionsService } from './revisions.service';

@Module({
    imports: [PrismaModule, ResourceModule, SectionModule],
    controllers: [RevisionsController],
    providers: [RevisionsService],
})
export class RevisionsModule {}
