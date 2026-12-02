import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { canMoveApplicationStatus, JobApplicationStatusModel } from '@repo/shared';
import { PrismaService } from '@/prisma/prisma.service';

@Injectable()
export class UpdateJobApplicationStatusService {
    constructor(private prisma: PrismaService) {}

    async execute(id: string, data: JobApplicationStatusModel) {
        const application = await this.prisma.jobApplication.findUnique({ where: { id } });
        if (!application) throw new NotFoundException('Job application not found');
        // Same rules as the admin applications API (ADM-09: this route let Pending jump straight to Hired).
        if (!canMoveApplicationStatus(application.status, data.status)) {
            throw new BadRequestException(`Invalid status transition from '${application.status}' to '${data.status}'`);
        }
        await this.prisma.jobApplication.update({
            where: { id },
            data: { status: data.status as any, notes: data.notes ?? application.notes },
        });
    }
}
