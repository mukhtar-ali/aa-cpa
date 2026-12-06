import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@/prisma/prisma.service';

/** Saves a new manual order for the job postings (the admin's drag-and-drop list), ADM-28. */
@Injectable()
export class ReorderJobsService {
    constructor(private readonly prisma: PrismaService) {}

    async execute(items: Array<{ id: string; order: number }>) {
        const found = await this.prisma.job.findMany({
            where: { id: { in: items.map((i) => i.id) }, isDeleted: false },
            select: { id: true },
        });
        if (found.length !== items.length) throw new NotFoundException('One or more job postings were not found');

        await this.prisma.$transaction(
            items.map((item) => this.prisma.job.update({ where: { id: item.id }, data: { order: item.order } })),
        );
        return { success: true };
    }
}
