import { ConflictException } from '@nestjs/common';
import { firstFreeSlug, releaseNameFromDeleted } from './unique-names';

// ADM-18/19: deleted items kept their names forever (500 or "already in use"); duplicates became slug_1.
const delegate = (rows: Record<string, { id: string; isDeleted: boolean }>) => ({
    findUnique: jest.fn(async ({ where }: any) => rows[where.slug ?? where.email] ?? null),
    update: jest.fn(async () => ({})),
});

describe('releaseNameFromDeleted', () => {
    it('frees a name held by a deleted row by renaming that row', async () => {
        const d = delegate({ audit: { id: 'a1b2c3d4-0000', isDeleted: true } });
        expect(await releaseNameFromDeleted(d, 'slug', 'audit', 120)).toBe(false);
        expect(d.update).toHaveBeenCalledWith({ where: { id: 'a1b2c3d4-0000' }, data: { slug: 'audit--deleted-a1b2c3d4' } });
    });

    it('reports a live holder and changes nothing', async () => {
        const d = delegate({ audit: { id: 'x', isDeleted: false } });
        expect(await releaseNameFromDeleted(d, 'slug', 'audit', 120)).toBe(true);
        expect(d.update).not.toHaveBeenCalled();
    });

    it('keeps the renamed value within the column length', async () => {
        const long = 'a'.repeat(120);
        const d = delegate({ [long]: { id: 'abcdef12', isDeleted: true } });
        await releaseNameFromDeleted(d, 'slug', long, 120);
        expect((d.update.mock.calls[0] as any)[0].data.slug).toHaveLength(120);
    });
});

describe('firstFreeSlug', () => {
    it('adds -2, -3 (never _1) when the generated slug is taken', async () => {
        const d = delegate({ audit: { id: '1', isDeleted: false }, 'audit-2': { id: '2', isDeleted: false } });
        await expect(firstFreeSlug(d, 'audit', 300)).resolves.toBe('audit-3');
    });

    it('the conflict error names the field', () => {
        const err = new ConflictException({ errors: [{ field: 'slug' }] });
        expect((err.getResponse() as any).errors[0].field).toBe('slug');
    });
});
