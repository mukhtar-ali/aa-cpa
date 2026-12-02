import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@/prisma/prisma.service';
import { jobApplicationMapEntityToModel } from '../helpers/job.mapper';

@Injectable()
export class GetJobApplicationByIdService {
    constructor(private prisma: PrismaService) {}

    /**
     * No CV link here on purpose: a CV is only opened through GET /api/admin/applications/:id/resume, which writes the
     * cv.download audit event. A signed link in list/detail responses would let anyone with the response skip the log.
     */
    async execute(id: string) {
        const application = await this.prisma.jobApplication.findUnique({
            where: { id },
            include: { job: { include: { translations: true } } },
        });
        if (!application) throw new NotFoundException('Job application not found');
        return jobApplicationMapEntityToModel(application);
    }
}
