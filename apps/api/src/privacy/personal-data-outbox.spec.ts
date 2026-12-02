import { legacyApplicationAckIds } from './personal-data-outbox';

// An in-memory email_outbox that applies the filter legacyApplicationAckIds sends (template + OR of to/createdAt).
const outbox = (rows: { id: string; template: string; to: string; createdAt: Date; payload: Record<string, unknown> }[]) => ({
    findMany: jest.fn(async ({ where }: any) =>
        rows
            .filter((r) => r.template === where.template)
            .filter((r) =>
                where.OR.some((c: any) => r.to === c.to && r.createdAt >= c.createdAt.gte && r.createdAt <= c.createdAt.lte),
            )
            .map(({ id, payload }) => ({ id, payload })),
    ),
});

describe('legacyApplicationAckIds (retention and delete for acknowledgements queued without an application id)', () => {
    const applied = new Date('2025-10-01T09:00:00.000Z');
    const at = (ms: number) => new Date(applied.getTime() + ms);
    const rows = [
        { id: 'old-ack', template: 'application-ack', to: 'sara@example.com', createdAt: at(15), payload: { fullName: 'Sara' } },
        { id: 'newer-ack', template: 'application-ack', to: 'sara@example.com', createdAt: at(86_400_000 * 200), payload: { fullName: 'Sara' } },
        { id: 'newer-ack-with-id', template: 'application-ack', to: 'sara@example.com', createdAt: at(10), payload: { applicationId: 'app-2' } },
        { id: 'lead-ack', template: 'lead-ack', to: 'sara@example.com', createdAt: at(5), payload: { fullName: 'Sara' } },
        { id: 'someone-else', template: 'application-ack', to: 'omar@example.com', createdAt: at(5), payload: {} },
    ];

    it('finds the acknowledgement queued with the expired application, and nothing else', async () => {
        const ids = await legacyApplicationAckIds(outbox(rows), [{ email: 'sara@example.com', createdAt: applied }]);
        expect(ids).toEqual(['old-ack']);
    });

    it('does nothing without applications', async () => {
        const o = outbox(rows);
        expect(await legacyApplicationAckIds(o, [])).toEqual([]);
        expect(o.findMany).not.toHaveBeenCalled();
    });
});
