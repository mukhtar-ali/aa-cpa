import { Injectable, InternalServerErrorException, Logger, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@/prisma/prisma.service';
import { ResourceService } from '@/resource/resource.service';
import { legacyApplicationAckIds, outboxWhereForPerson } from '@/privacy/personal-data-outbox';

@Injectable()
export class DeleteJobApplicationService {
    private readonly logger = new Logger(DeleteJobApplicationService.name);

    constructor(
        private prisma: PrismaService,
        private resources: ResourceService,
    ) {}

    /**
     * Deletes an application with everything that holds the applicant's data (ADM-03): the CV file first (if that fails
     * the record is kept, so the CV is never orphaned), then in one transaction the record, its consent record and the
     * staff and acknowledgement emails about it.
     */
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
        const outboxWhere = outboxWhereForPerson({ applicationIds: [id] });
        await this.prisma.$transaction(async (tx) => {
            await tx.consentRecord.deleteMany({ where: { subjectType: 'application', subjectId: id } });
            if (outboxWhere) await tx.emailOutbox.deleteMany({ where: outboxWhere });
            const legacyAckIds = await legacyApplicationAckIds(tx.emailOutbox, [application]);
            if (legacyAckIds.length > 0) await tx.emailOutbox.deleteMany({ where: { id: { in: legacyAckIds } } });
            await tx.jobApplication.delete({ where: { id } });
        });
    }
}
