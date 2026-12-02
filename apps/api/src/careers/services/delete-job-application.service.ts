import { Injectable, InternalServerErrorException, Logger, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@/prisma/prisma.service';
import { ResourceService } from '@/resource/resource.service';

@Injectable()
export class DeleteJobApplicationService {
    private readonly logger = new Logger(DeleteJobApplicationService.name);

    constructor(
        private prisma: PrismaService,
        private resources: ResourceService,
    ) {}

    /** Deletes the CV file first; if that fails the record is kept so the CV is never orphaned without a trace. */
    async execute(id: string) {
        const application = await this.prisma.jobApplication.findUnique({ where: { id } });
        if (!application) throw new NotFoundException('Job application not found');
        if (application.resumeKey) {
            try {
                await this.resources.deleteStoredFile(application.resumeKey);
            } catch (err) {
                this.logger.error(`Could not delete the CV of application ${id}: ${(err as Error).message}`);
                throw new InternalServerErrorException('The CV file could not be deleted, so the application was kept. Try again.');
            }
        }
        await this.prisma.jobApplication.delete({ where: { id } });
    }
}
