import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@/prisma/prisma.service';
import { ContentAuditService } from '@/audit/content-audit.service';

@Injectable()
export class DeleteNewsService {
    constructor(
        private prisma: PrismaService,
        private readonly contentAudit: ContentAuditService,
    ) {}

    async execute(newsId: string) {
        const news = await this.prisma.news.findUnique({ where: { id: newsId } });
        if (!news || news.isDeleted) throw new NotFoundException('News article not found');
        await this.contentAudit.change('article', newsId, (tx) => tx.news.update({ where: { id: newsId }, data: { isDeleted: true, deletedAt: new Date() } }));
    }
}
