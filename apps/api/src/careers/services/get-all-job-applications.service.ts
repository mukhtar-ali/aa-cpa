import { Injectable } from '@nestjs/common';
import { JobApplicationQueryModel } from '@repo/shared';
import { PrismaService } from '@/prisma/prisma.service';
import { buildPaginationResult } from '@/common/pagination/pagination.util';
import { jobApplicationMapEntityToModel } from '../helpers/job.mapper';

/** What a search term is matched against: name, email and mobile (with or without the leading 0 / +966). */
export function applicationSearchWhere(q: string | undefined) {
    const term = q?.trim();
    if (!term) return undefined;
    const digits = term.replace(/\D/g, '');
    const local = digits.replace(/^(?:00966|966|0)/, '');
    return {
        OR: [
            { fullName: { contains: term } },
            { email: { contains: term } },
            { mobile: { contains: term } },
            ...(local.length >= 4 ? [{ mobile: { contains: local } }] : []),
        ],
    };
}

@Injectable()
export class GetAllJobApplicationsService {
    constructor(private prisma: PrismaService) {}

    /** No CV links in the list: a CV opens only through GET /api/admin/applications/:id/resume (audited). */
    async execute(query: JobApplicationQueryModel, jobId?: string) {
        const { pageNumber = 1, pageSize = 10 } = query;
        const where: any = {};
        if (jobId ?? query.jobId) where.jobId = jobId ?? query.jobId;
        if (query.status) where.status = query.status;
        const search = applicationSearchWhere(query.q);
        if (search) Object.assign(where, search);

        const [items, total] = await Promise.all([
            this.prisma.jobApplication.findMany({
                where, skip: (pageNumber - 1) * pageSize, take: pageSize,
                orderBy: { createdAt: 'desc' },
                include: {
                    job: { include: { translations: true } },
                    assignedTo: { select: { id: true, fullName: true, username: true } },
                },
            }),
            this.prisma.jobApplication.count({ where }),
        ]);
        return buildPaginationResult(items.map(jobApplicationMapEntityToModel), total, pageNumber, pageSize);
    }
}
