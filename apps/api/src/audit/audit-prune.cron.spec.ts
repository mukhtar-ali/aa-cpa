import { AuditPruneCron } from './audit-prune.cron';

describe('AuditPruneCron', () => {
    it('deletes events and sign-in attempts older than five years in batches and records one prune event', async () => {
        const prisma: any = {
            auditEvent: {
                findMany: jest.fn().mockResolvedValueOnce([{ id: 'a' }, { id: 'b' }]).mockResolvedValue([]),
                deleteMany: jest.fn().mockResolvedValue({ count: 2 }),
            },
            loginAttempt: {
                findMany: jest.fn().mockResolvedValueOnce([{ id: 'l' }]).mockResolvedValue([]),
                deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
            },
        };
        const audit: any = { record: jest.fn().mockResolvedValue(undefined) };
        const now = new Date('2031-06-01T00:00:00Z');
        const result = await new AuditPruneCron(prisma, audit).prune(now);
        expect(result).toEqual({ events: 2, signIns: 1 });
        expect(prisma.auditEvent.findMany.mock.calls[0][0].where.at.lt.toISOString()).toBe('2026-06-01T00:00:00.000Z');
        expect(audit.record).toHaveBeenCalledWith(expect.objectContaining({ action: 'audit.prune', meta: expect.objectContaining({ events: 2, signIns: 1 }) }));
    });

    it('records nothing when there is nothing to prune', async () => {
        const prisma: any = {
            auditEvent: { findMany: jest.fn().mockResolvedValue([]), deleteMany: jest.fn() },
            loginAttempt: { findMany: jest.fn().mockResolvedValue([]), deleteMany: jest.fn() },
        };
        const audit: any = { record: jest.fn() };
        await new AuditPruneCron(prisma, audit).prune();
        expect(audit.record).not.toHaveBeenCalled();
    });
});
