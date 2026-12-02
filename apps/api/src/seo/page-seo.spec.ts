import { findPageSeo } from './page-seo';

const prismaWith = (rows: Record<string, { title: string; updatedAt: Date }>) =>
    ({ seo: { findUnique: jest.fn(({ where }) => Promise.resolve(rows[where.pageKey] ?? null)) } }) as any;
const row = (title: string, day: number) => ({ title, updatedAt: new Date(Date.UTC(2026, 0, day)) });

describe('findPageSeo', () => {
    it('answers both names of the articles listing with the one saved last', async () => {
        const prisma = prismaWith({ articles: row('seeded', 1), news: row('edited', 2) });
        for (const key of ['articles', 'news']) expect(await findPageSeo(prisma, key)).toMatchObject({ title: 'edited' });
        const newer = prismaWith({ articles: row('edited later', 3), news: row('edited', 2) });
        expect(await findPageSeo(newer, 'news')).toMatchObject({ title: 'edited later' });
    });

    it('answers nothing when neither was saved, and reads other pages by their own name', async () => {
        expect(await findPageSeo(prismaWith({}), 'articles')).toBeNull();
        expect(await findPageSeo(prismaWith({ about: row('about', 1) }), 'about')).toMatchObject({ title: 'about' });
    });
});
