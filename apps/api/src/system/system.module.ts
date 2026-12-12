import { Module } from '@nestjs/common';
import { SectionModule } from '@/section/section.module';
import { SystemController } from './system.controller';
import { SystemService } from './system.service';

@Module({
    imports: [SectionModule],
    controllers: [SystemController],
    providers: [SystemService],
})
export class SystemModule {}
