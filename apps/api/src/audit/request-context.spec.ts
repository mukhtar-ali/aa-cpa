import { AuditContextMiddleware, currentAuditContext, runWithAuditContext } from './request-context';

describe('audit request context', () => {
    it('is empty outside a request', () => {
        expect(currentAuditContext()).toBeUndefined();
    });

    it('gives each request its own context with the request, a request id and audited = false', async () => {
        const seen: Array<ReturnType<typeof currentAuditContext>> = [];
        const middleware = new AuditContextMiddleware();
        await Promise.all(
            [{ ip: '1.1.1.1' }, { ip: '2.2.2.2' }].map(
                (req) =>
                    new Promise<void>((resolve) =>
                        middleware.use(req, undefined, () => {
                            setTimeout(() => {
                                seen.push(currentAuditContext());
                                resolve();
                            }, 5);
                        }),
                    ),
            ),
        );
        expect(seen.map((c) => c?.req?.ip).sort()).toEqual(['1.1.1.1', '2.2.2.2']);
        expect(seen[0]?.requestId).not.toBe(seen[1]?.requestId);
        expect(seen.every((c) => c?.audited === false)).toBe(true);
    });

    it('keeps the context through awaits inside runWithAuditContext', async () => {
        await runWithAuditContext({ req: { ip: '3.3.3.3' } as never }, async () => {
            await new Promise((resolve) => setTimeout(resolve, 1));
            expect(currentAuditContext()?.req?.ip).toBe('3.3.3.3');
        });
    });
});
