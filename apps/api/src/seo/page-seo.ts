import type { PrismaService } from '@/prisma/prisma.service';

/** The articles listing has two names: `news` (the News screen) and `articles` (Settings, the seed). One page, stored as `articles`. */
export const canonicalPageKey = (pageKey: string) => (pageKey === 'news' ? 'articles' : pageKey);

/** The stored search settings of a page. Older data may hold the articles listing under `news`: the one saved last counts. */
export async function findPageSeo(prisma: PrismaService, pageKey: string) {
    const find = (key: string) => prisma.seo.findUnique({ where: { pageKey: key } });
    if (canonicalPageKey(pageKey) !== 'articles') return find(pageKey);
    const rows = await Promise.all([find('articles'), find('news')]);
    return rows.filter((row) => !!row).sort((a, b) => Number(b.updatedAt) - Number(a.updatedAt))[0] ?? null;
}
