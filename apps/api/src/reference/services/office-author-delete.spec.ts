import { passThroughContentAudit } from '@/audit/testing';
import { ConflictException, NotFoundException } from '@nestjs/common';
import { AuthorsService } from '@/news/authors/authors.service';
import { OfficesService } from './offices.service';

// ADM-24: deleting an office used by a job succeeded, and a deleted author kept showing on their articles.
describe('deleting an office', () => {
    const prisma: any = {
        office: { findUnique: jest.fn(), update: jest.fn() },
        job: { count: jest.fn() },
    };
    const service = new OfficesService(prisma, passThroughContentAudit(prisma));

    // Only this describe's mocks: resetting all of them would also wipe the author mocks below.
    beforeEach(() => [prisma.office.findUnique, prisma.office.update, prisma.job.count].forEach((mock) => mock.mockReset()));

    it('refuses with a 409 while a job still uses it, and changes nothing', async () => {
        prisma.office.findUnique.mockResolvedValue({ id: 'o1', isDeleted: false });
        prisma.job.count.mockResolvedValue(2);
        await expect(service.delete('o1')).rejects.toThrow(ConflictException);
        await expect(service.delete('o1')).rejects.toThrow('2 job(s)');
        expect(prisma.job.count).toHaveBeenCalledWith({ where: { officeId: 'o1', isDeleted: false } });
        expect(prisma.office.update).not.toHaveBeenCalled();
    });

    it('deletes an office no job uses', async () => {
        prisma.office.findUnique.mockResolvedValue({ id: 'o1', isDeleted: false });
        prisma.job.count.mockResolvedValue(0);
        await service.delete('o1');
        expect(prisma.office.update).toHaveBeenCalledWith(expect.objectContaining({ where: { id: 'o1' }, data: expect.objectContaining({ isDeleted: true }) }));
    });

    it('still says not found for an unknown or already deleted office', async () => {
        prisma.office.findUnique.mockResolvedValue({ id: 'o1', isDeleted: true });
        await expect(service.delete('o1')).rejects.toThrow(NotFoundException);
        expect(prisma.job.count).not.toHaveBeenCalled();
    });
});

describe('deleting an author', () => {
    const prisma: any = {
        author: { findUnique: jest.fn(), update: jest.fn((args) => ({ op: 'author.update', args })) },
        news: { updateMany: jest.fn((args) => ({ op: 'news.updateMany', args })) },
        $transaction: jest.fn(async (ops: unknown[]) => ops.map((op) => op)),
    };
    const service = new AuthorsService(prisma, passThroughContentAudit(prisma));

    beforeEach(() => jest.clearAllMocks());

    it('takes the author off their articles and soft-deletes them in one audited transaction', async () => {
        prisma.author.findUnique.mockResolvedValue({ id: 'a1', isDeleted: false });
        const tx: any = { author: { update: jest.fn() }, news: { updateMany: jest.fn() } };
        const contentAudit: any = { change: jest.fn((_type, _id, run) => run(tx)) };
        await new AuthorsService(prisma, contentAudit).delete('a1');
        expect(contentAudit.change).toHaveBeenCalledWith('author', 'a1', expect.any(Function));
        expect(tx.news.updateMany).toHaveBeenCalledWith({ where: { authorId: 'a1' }, data: { authorId: null } });
        expect(tx.author.update).toHaveBeenCalledWith({ where: { id: 'a1' }, data: { isDeleted: true } });
    });

    it('does nothing for an unknown author', async () => {
        prisma.author.findUnique.mockResolvedValue(null);
        await expect(service.delete('a1')).rejects.toThrow(NotFoundException);
        expect(prisma.$transaction).not.toHaveBeenCalled();
    });
});
