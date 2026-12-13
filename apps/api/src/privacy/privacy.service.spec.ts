import { BadRequestException, InternalServerErrorException } from '@nestjs/common';
import { PrivacyService } from './privacy.service';
import { ConsentService } from './consent.service';

describe('PrivacyService (PDPL Export, Erase & Retention Job)', () => {
    let service: PrivacyService;
    let audit: any;
    let consentService: ConsentService;
    let prisma: any;
    let resourceService: any;

    beforeEach(() => {
        prisma = {
            $transaction: jest.fn().mockImplementation(async (fn: any) => fn(prisma)),
            section: {
                findUnique: jest.fn().mockResolvedValue({
                    type: 'notification-settings',
                    data: { retentionMonths: 12 },
                }),
            },
            contact: {
                findMany: jest.fn().mockResolvedValue([{ id: 'lead-1', email: 'subject@example.com' }]),
                deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
            },
            jobApplication: {
                findMany: jest.fn().mockResolvedValue([
                    {
                        id: 'app-1',
                        email: 'subject@example.com',
                        resumeKey: 'http://localhost:3011/private-files/resumes/cv-1.pdf',
                        createdAt: new Date('2025-01-01T10:00:00Z'),
                    },
                ]),
                deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
            },
            consentRecord: {
                findMany: jest.fn().mockResolvedValue([
                    { id: 'c-1', email: 'subject@example.com', subjectId: 'lead-1' },
                    { id: 'c-2', email: 'subject@example.com', subjectId: 'app-1' },
                ]),
                deleteMany: jest.fn().mockResolvedValue({ count: 2 }),
            },
            emailOutbox: {
                deleteMany: jest.fn().mockResolvedValue({ count: 3 }),
                findMany: jest.fn().mockResolvedValue([
                    { id: 'legacy-ack', payload: { fullName: 'Subject' } },
                    { id: 'ack-with-id', payload: { applicationId: 'app-9' } },
                ]),
            },
            erasureLog: {
                create: jest.fn().mockImplementation(({ data }: any) =>
                    Promise.resolve({ id: 'erasure-1', ...data }),
                ),
            },
        };

        resourceService = {
            deleteStoredFile: jest.fn().mockResolvedValue(undefined),
        };

        consentService = new ConsentService(prisma);
        audit = { record: jest.fn().mockResolvedValue(undefined) };
        service = new PrivacyService(prisma, consentService, resourceService, audit);
    });

    // Feature 005: PDPL actions are audited without the email itself; a failed event stops the action.
    it('records privacy.export with the email hash, never the email', async () => {
        await service.exportForEmail('subject@example.com');
        const event = audit.record.mock.calls[0][0];
        expect(event).toMatchObject({ action: 'privacy.export', targetType: 'privacy', targetId: expect.stringMatching(/^[a-f0-9]{64}$/) });
        expect(JSON.stringify(event)).not.toContain('subject@example.com');
    });

    it('refuses the export when the audit event cannot be written', async () => {
        audit.record.mockRejectedValue(new Error('audit down'));
        await expect(service.exportForEmail('subject@example.com')).rejects.toThrow('audit down');
    });

    it('records privacy.erase inside the erasure transaction with the erasure log id', async () => {
        await service.eraseForEmail('subject@example.com', true, 'admin-1');
        const [event, tx] = audit.record.mock.calls[0];
        expect(tx).toBe(prisma);
        expect(event).toMatchObject({ action: 'privacy.erase', meta: expect.objectContaining({ erasureLogId: 'erasure-1' }) });
        expect(JSON.stringify(event)).not.toContain('subject@example.com');
    });

    it('exports all leads, job applications, and consent records for an email', async () => {
        const res = await service.exportForEmail('subject@example.com');
        expect(res.email).toBe('subject@example.com');
        expect(res.leads).toHaveLength(1);
        expect(res.applications).toHaveLength(1);
        expect(res.consentRecords).toHaveLength(2);
    });

    it('a leads-only export holds no applicant data and says what it left out', async () => {
        const res = await service.exportForEmail('subject@example.com', { leads: true, applications: false });
        expect(prisma.jobApplication.findMany).not.toHaveBeenCalled();
        expect(res.leads).toHaveLength(1);
        expect(res.applications).toEqual([]);
        expect(res.omitted).toEqual(['applications']);
        expect(prisma.consentRecord.findMany).toHaveBeenCalledWith({
            where: { email: 'subject@example.com', subjectType: { in: ['contact', 'quote'] } },
        });
        expect(audit.record).toHaveBeenCalledWith(expect.objectContaining({ meta: expect.objectContaining({ omitted: ['applications'] }) }));
    });

    it('an applications-only export holds no leads and reads only application consent', async () => {
        const res = await service.exportForEmail('subject@example.com', { leads: false, applications: true });
        expect(prisma.contact.findMany).not.toHaveBeenCalled();
        expect(res.leads).toEqual([]);
        expect(res.applications).toHaveLength(1);
        expect(res.omitted).toEqual(['leads']);
        expect(prisma.consentRecord.findMany).toHaveBeenCalledWith({
            where: { email: 'subject@example.com', subjectType: { in: ['application'] } },
        });
    });

    it('a full export is complete and omits nothing', async () => {
        const res = await service.exportForEmail('subject@example.com');
        expect(res.omitted).toEqual([]);
        expect(prisma.consentRecord.findMany).toHaveBeenCalledWith({ where: { email: 'subject@example.com' } });
    });

    it('erases all records and resume files for an email and writes an anonymized ErasureLog without raw email', async () => {
        const res = await service.eraseForEmail('subject@example.com', true, 'admin-1');

        expect(resourceService.deleteStoredFile).toHaveBeenCalledWith('http://localhost:3011/private-files/resumes/cv-1.pdf');
        expect(prisma.contact.deleteMany).toHaveBeenCalledWith({
            where: { email: 'subject@example.com' },
        });
        expect(prisma.jobApplication.deleteMany).toHaveBeenCalledWith({
            where: { email: 'subject@example.com' },
        });
        expect(prisma.consentRecord.deleteMany).toHaveBeenCalledWith({
            where: { email: 'subject@example.com' },
        });
        expect(prisma.erasureLog.create).toHaveBeenCalledWith({
            data: expect.objectContaining({
                emailHash: expect.stringMatching(/^[a-f0-9]{64}$/),
                requestedById: 'admin-1',
                itemsErased: {
                    leadsCount: 1,
                    applicationsCount: 1,
                    consentRecordsCount: 2,
                    emailsCount: 3,
                    resumesDeletedCount: 1,
                },
            }),
        });
        expect(JSON.stringify(res.erasureLog)).not.toContain('subject@example.com');
        // ADM-03: the staff and acknowledgement emails about this person go too.
        expect(prisma.emailOutbox.deleteMany).toHaveBeenCalledWith({
            where: {
                OR: [
                    { to: 'subject@example.com' },
                    { payload: { path: '$.email', equals: 'subject@example.com' } },
                    { payload: { path: '$.leadId', equals: 'lead-1' } },
                    { payload: { path: '$.applicationId', equals: 'app-1' } },
                ],
            },
        });
    });

    it('stops without erasing any record when a CV file cannot be deleted', async () => {
        resourceService.deleteStoredFile.mockRejectedValueOnce(new Error('storage down'));
        await expect(service.eraseForEmail('subject@example.com', true, 'admin-1')).rejects.toThrow(
            InternalServerErrorException,
        );
        expect(prisma.jobApplication.deleteMany).not.toHaveBeenCalled();
        expect(prisma.contact.deleteMany).not.toHaveBeenCalled();
        expect(prisma.erasureLog.create).not.toHaveBeenCalled();
    });

    it('retention keeps an application whose CV could not be deleted, for the next run', async () => {
        resourceService.deleteStoredFile.mockRejectedValueOnce(new Error('storage down'));
        expect(await service.purgeExpiredApplications()).toBe(0);
        expect(prisma.jobApplication.deleteMany).not.toHaveBeenCalled();
    });

    it('retention also deletes acknowledgements queued without an application id, matched by address and time', async () => {
        prisma.jobApplication.findMany.mockResolvedValueOnce([
            { id: 'app-1', email: 'subject@example.com', createdAt: new Date('2025-01-01T10:00:00Z'), resumeKey: 'k' },
        ]);
        await service.purgeExpiredApplications();
        const query = prisma.emailOutbox.findMany.mock.calls[0][0];
        expect(query.where.template).toBe('application-ack');
        expect(query.where.OR[0].to).toBe('subject@example.com');
        expect(prisma.emailOutbox.deleteMany).toHaveBeenCalledWith({ where: { id: { in: ['legacy-ack'] } } });
    });

    it('rejects erasure when confirm is not true', async () => {
        await expect(
            service.eraseForEmail('subject@example.com', false as any, 'admin-1'),
        ).rejects.toThrow(BadRequestException);
    });

    it('purges expired job applications older than retentionMonths in daily cron job', async () => {
        const count = await service.purgeExpiredApplications();
        expect(count).toBe(1);
        expect(resourceService.deleteStoredFile).toHaveBeenCalledWith('http://localhost:3011/private-files/resumes/cv-1.pdf');
        expect(prisma.jobApplication.deleteMany).toHaveBeenCalled();
    });
});
