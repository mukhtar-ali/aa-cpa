import { of, lastValueFrom } from 'rxjs';
import { AuditOnWriteInterceptor, targetTypeForPath } from './audit-on-write.interceptor';
import { runWithAuditContext, currentAuditContext } from './request-context';

describe('AuditOnWriteInterceptor', () => {
    const run = async (req: Record<string, unknown>, handler: () => unknown = () => 'ok') => {
        const audit: any = { record: jest.fn().mockResolvedValue(undefined) };
        const interceptor = new AuditOnWriteInterceptor(audit);
        const context: any = { switchToHttp: () => ({ getRequest: () => req }) };
        const result = await runWithAuditContext({ req: req as never }, () =>
            lastValueFrom(interceptor.intercept(context, { handle: () => of(handler()) })),
        );
        return { audit, result };
    };

    it('writes a generic admin.write event for a signed-in write that recorded nothing specific', async () => {
        const { audit, result } = await run({ method: 'PUT', originalUrl: '/api/admin/offices/0f6b2d7e-1a2b-4c3d-8e9f-001122334455', params: {}, user: { id: 'u1' } });
        expect(result).toBe('ok');
        expect(audit.record).toHaveBeenCalledWith(expect.objectContaining({ action: 'admin.write', targetType: 'office', targetId: '0f6b2d7e-1a2b-4c3d-8e9f-001122334455' }));
    });

    it('adds nothing when the request already recorded a specific event (one request, one event)', async () => {
        const { audit } = await run({ method: 'POST', originalUrl: '/api/admin/services', params: {}, user: { id: 'u1' } }, () => {
            currentAuditContext()!.audited = true;
            return 'ok';
        });
        expect(audit.record).not.toHaveBeenCalled();
    });

    it('ignores reads, public writes and session plumbing', async () => {
        for (const req of [
            { method: 'GET', originalUrl: '/api/admin/leads', user: { id: 'u1' } },
            { method: 'POST', originalUrl: '/api/contact' },
            { method: 'POST', originalUrl: '/api/auth/logout', user: { id: 'u1' } },
        ]) {
            const { audit } = await run(req);
            expect(audit.record).not.toHaveBeenCalled();
        }
    });

    it('keeps the response when the generic event cannot be written', async () => {
        const audit: any = { record: jest.fn().mockRejectedValue(new Error('db down')) };
        const interceptor = new AuditOnWriteInterceptor(audit);
        const req = { method: 'DELETE', originalUrl: '/api/admin/faqs/1', params: { id: '1' }, user: { id: 'u1' } };
        const context: any = { switchToHttp: () => ({ getRequest: () => req }) };
        await expect(lastValueFrom(interceptor.intercept(context, { handle: () => of('done') }))).resolves.toBe('done');
    });

    it('maps admin paths to target types', () => {
        expect(targetTypeForPath('/api/admin/client-logos/reorder')).toBe('client_logo');
        expect(targetTypeForPath('/api/admin/sections/page-home')).toBe('section');
        expect(targetTypeForPath('/api/admin/job-departments/1')).toBe('job_department');
        expect(targetTypeForPath('/api/something-else')).toBe('system');
    });
});
