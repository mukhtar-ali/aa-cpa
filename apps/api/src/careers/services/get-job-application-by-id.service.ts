import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@/prisma/prisma.service';
import { noteAuthorNames } from '@/common/assignee';
import { jobApplicationMapEntityToModel } from '../helpers/job.mapper';

@Injectable()
export class GetJobApplicationByIdService {
    constructor(private prisma: PrismaService) {}

    /**
     * The full application for the admin (FR-041): details, assignee, notes with their authors' names and the consent
     * record. No CV link: a CV opens only through GET /api/admin/applications/:id/resume, which writes the
     * cv.download audit event.
     */
    async execute(id: string) {
        const application = await this.prisma.jobApplication.findUnique({
            where: { id },
            include: {
                job: { include: { translations: true } },
                assignedTo: { select: { id: true, fullName: true, username: true } },
            },
        });
        if (!application) throw new NotFoundException('Job application not found');
        const model = jobApplicationMapEntityToModel(application);
        const consent = await this.prisma.consentRecord.findFirst({
            where: { subjectType: 'application', subjectId: id },
            orderBy: { consentedAt: 'desc' },
        });
        const names = await noteAuthorNames(this.prisma.user as never, model.notes ?? []);
        return {
            ...model,
            notes: (model.notes ?? []).map((note) => ({ ...note, authorName: names[note.authorId] ?? undefined })),
            consentRecord: consent
                ? {
                      ipHash: consent.ipHash,
                      policyVersion: consent.policyVersion,
                      consentedAt: consent.consentedAt,
                      userAgent: consent.userAgent,
                  }
                : null,
        };
    }
}
