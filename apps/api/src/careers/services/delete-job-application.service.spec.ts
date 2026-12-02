import { InternalServerErrorException } from '@nestjs/common';
import { DeleteJobApplicationService } from './delete-job-application.service';

// ADM-03: deleting one application left its CV file, its consent record and the emails about it.
describe('DeleteJobApplicationService', () => {
    const setup = (deleteStoredFile = jest.fn().mockResolvedValue(undefined)) => {
        const tx = {
            consentRecord: { deleteMany: jest.fn().mockResolvedValue({ count: 1 }) },
            emailOutbox: { deleteMany: jest.fn().mockResolvedValue({ count: 2 }), findMany: jest.fn().mockResolvedValue([]) },
            jobApplication: { delete: jest.fn().mockResolvedValue({}) },
        };
        const prisma = {
            jobApplication: { findUnique: jest.fn().mockResolvedValue({ id: 'app-1', email: 'sara@example.com', createdAt: new Date('2025-01-01T10:00:00Z'), resumeKey: 'http://api/private-files/cv.pdf' }) },
            $transaction: jest.fn(async (fn: any) => fn(tx)),
        };
        return { tx, service: new DeleteJobApplicationService(prisma as never, { deleteStoredFile } as never) };
    };

    it('deletes the CV, the consent record, the emails and the record', async () => {
        const { tx, service } = setup();
        await service.execute('app-1');
        expect(tx.consentRecord.deleteMany).toHaveBeenCalledWith({ where: { subjectType: 'application', subjectId: 'app-1' } });
        expect(tx.emailOutbox.deleteMany).toHaveBeenCalledWith({ where: { OR: [{ payload: { path: '$.applicationId', equals: 'app-1' } }] } });
        expect(tx.jobApplication.delete).toHaveBeenCalledWith({ where: { id: 'app-1' } });
    });

    it('keeps everything when the CV file cannot be deleted', async () => {
        const { tx, service } = setup(jest.fn().mockRejectedValue(new Error('disk')));
        await expect(service.execute('app-1')).rejects.toThrow(InternalServerErrorException);
        expect(tx.jobApplication.delete).not.toHaveBeenCalled();
    });
});
