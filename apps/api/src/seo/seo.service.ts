import { Injectable } from '@nestjs/common';
import { SeoModel } from '@repo/shared';
import { PrismaService } from '@/prisma/prisma.service';
import { canonicalPageKey, findPageSeo } from './page-seo';

@Injectable()
export class SeoService {
    constructor(private prisma: PrismaService) {}

    async getByPageKey(pageKey: string) {
        return findPageSeo(this.prisma, pageKey);
    }

    async update(data: SeoModel) {
        const pageKey = canonicalPageKey(data.pageKey);
        return this.prisma.seo.upsert({
            where: { pageKey },
            update: { content: data.content as any },
            create: { pageKey, content: data.content as any },
        });
    }
}
