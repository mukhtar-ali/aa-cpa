import { AuditService } from './audit.service';
import { runWithAuditContext, currentAuditContext } from './request-context';

describe('AuditService.record', () => {
    const setup = () => {
        const prisma: any = {
            auditEvent: { create: jest.fn().mockResolvedValue({}) },
            user: { findUnique: jest.fn().mockResolvedValue({ fullName: 'Looked Up' }) },
        };
        return { prisma, service: new AuditService(prisma) };
    };

    it('takes the actor, address and request id from the request context and marks the request as audited', async () => {
        const { prisma, service } = setup();
        await runWithAuditContext({ req: { ip: '10.0.0.1', user: { id: 'u1', fullName: 'Partner' } }, requestId: 'r-1' }, async () => {
            await service.record({ action: 'cv.download', targetType: 'application', targetId: 'app-1', targetLabel: 'app-1' });
            expect(currentAuditContext()?.audited).toBe(true);
        });
        expect(prisma.auditEvent.create).toHaveBeenCalledWith({
            data: expect.objectContaining({ actorId: 'u1', actorName: 'Partner', actorKind: 'user', ipAddress: '10.0.0.1', requestId: 'r-1', action: 'cv.download' }),
        });
    });

    it('looks the actor name up when the request only carries the id', async () => {
        const { prisma, service } = setup();
        await runWithAuditContext({ req: { user: { id: 'u2' } } }, () => service.record({ action: 'user.update', targetType: 'user' }));
        expect(prisma.auditEvent.create.mock.calls[0][0].data).toMatchObject({ actorId: 'u2', actorName: 'Looked Up' });
    });

    it('records anonymous for a request without a user and system outside any request', async () => {
        const { prisma, service } = setup();
        await runWithAuditContext({ req: {} }, () => service.record({ action: 'admin.write', targetType: 'system' }));
        await service.record({ action: 'audit.prune', targetType: 'audit' });
        expect(prisma.auditEvent.create.mock.calls[0][0].data).toMatchObject({ actorKind: 'anonymous', actorId: null });
        expect(prisma.auditEvent.create.mock.calls[1][0].data).toMatchObject({ actorKind: 'system', actorName: 'System' });
    });

    it('writes through the caller’s transaction client when given', async () => {
        const { prisma, service } = setup();
        const tx: any = { auditEvent: { create: jest.fn().mockResolvedValue({}) }, user: prisma.user };
        await service.record({ action: 'content.publish', targetType: 'service' }, tx);
        expect(tx.auditEvent.create).toHaveBeenCalledTimes(1);
        expect(prisma.auditEvent.create).not.toHaveBeenCalled();
    });

    it('propagates a failed insert (fail-closed) and does not mark the request as audited', async () => {
        const { prisma, service } = setup();
        prisma.auditEvent.create.mockRejectedValue(new Error('db down'));
        await runWithAuditContext({ req: { user: { id: 'u1', fullName: 'P' } } }, async () => {
            await expect(service.record({ action: 'privacy.erase', targetType: 'privacy' })).rejects.toThrow('db down');
            expect(currentAuditContext()?.audited).toBe(false);
        });
    });

    it('truncates long labels and ids to the column sizes', async () => {
        const { prisma, service } = setup();
        await service.record({ action: 'content.update', targetType: 'article', targetId: 'x'.repeat(100), targetLabel: 'y'.repeat(500) });
        const data = prisma.auditEvent.create.mock.calls[0][0].data;
        expect(data.targetId).toHaveLength(64);
        expect(data.targetLabel).toHaveLength(200);
    });
});
