import { NotFoundException } from '@nestjs/common';
import { ReorderJobsService } from './reorder-jobs.service';

// ADM-28: jobs can be put in a manual order from the admin.
describe('ReorderJobsService', () => {
    const makePrisma = (existing: string[]) => {
        const update = jest.fn((args: unknown) => args);
        return {
            update,
            prisma: {
                job: {
                    findMany: jest.fn().mockResolvedValue(existing.map((id) => ({ id }))),
                    update,
                },
                $transaction: jest.fn((ops: unknown[]) => Promise.all(ops)),
            } as any,
        };
    };

    it('writes each job its new position in one transaction', async () => {
        const { prisma, update } = makePrisma(['a', 'b']);
        await new ReorderJobsService(prisma).execute([
            { id: 'b', order: 0 },
            { id: 'a', order: 1 },
        ]);
        expect(prisma.$transaction).toHaveBeenCalledTimes(1);
        expect(update).toHaveBeenCalledWith({ where: { id: 'b' }, data: { order: 0 } });
        expect(update).toHaveBeenCalledWith({ where: { id: 'a' }, data: { order: 1 } });
    });

    it('refuses the whole change when a job is missing or deleted, and writes nothing', async () => {
        const { prisma, update } = makePrisma(['a']);
        await expect(
            new ReorderJobsService(prisma).execute([
                { id: 'a', order: 0 },
                { id: 'gone', order: 1 },
            ]),
        ).rejects.toBeInstanceOf(NotFoundException);
        expect(update).not.toHaveBeenCalled();
    });
});
