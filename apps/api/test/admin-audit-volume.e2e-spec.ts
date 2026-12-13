import { PrismaService } from '@/prisma/prisma.service';
import { AuditQueryService } from '@/audit/audit-query.service';
import { assertTestDatabase } from './audit-e2e-helpers';

/**
 * Feature 005 T021: the Audit Log stays fast at 1,000,000 events (SC-003). Slow (several minutes to seed), so it is
 * skipped unless asked for, and excluded from the default CI e2e run (plan.md, Complexity Tracking). Run by hand before
 * the B1 pull request and before each release, and paste the timings into the PR:
 *
 *   AUDIT_VOLUME=1 pnpm --filter api test:e2e -- admin-audit-volume
 */
const run = process.env.AUDIT_VOLUME === '1' ? describe : describe.skip;

run('Audit Log at one million events (slow)', () => {
    const prisma = new PrismaService();
    const query = new AuditQueryService(prisma);
    const TOTAL = 1_000_000;
    const BATCH = 10_000;
    const actors = Array.from({ length: 20 }, (_, i) => `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`);
    const types = ['service', 'sector', 'article', 'lead', 'application', 'user', 'redirect', 'settings'];
    const actions = ['content.update', 'content.publish', 'lead.update', 'user.update', 'settings.update', 'cv.download'];
    const start = new Date('2022-01-01T00:00:00Z').getTime();
    const span = 5 * 365 * 24 * 3600 * 1000;

    beforeAll(async () => {
        await prisma.$connect();
        await assertTestDatabase(prisma);
        await prisma.$executeRawUnsafe('TRUNCATE TABLE audit_events');
        for (let offset = 0; offset < TOTAL; offset += BATCH) {
            await prisma.auditEvent.createMany({
                data: Array.from({ length: BATCH }, (_, i) => {
                    const n = offset + i;
                    return {
                        at: new Date(start + Math.floor((n / TOTAL) * span)),
                        actorId: actors[n % actors.length],
                        actorName: `Actor ${n % actors.length}`,
                        actorKind: 'user' as const,
                        action: actions[n % actions.length],
                        targetType: types[n % types.length],
                        targetId: `t-${n % 5000}`,
                        targetLabel: `Item ${n % 5000}`,
                    };
                }),
            });
        }
    }, 30 * 60_000);

    afterAll(async () => {
        await prisma.$executeRawUnsafe('TRUNCATE TABLE audit_events');
        await prisma.$disconnect();
    }, 10 * 60_000);

    /** The index MySQL chose, read from EXPLAIN FORMAT=JSON (one text column; Prisma renames plain EXPLAIN's columns). */
    const usedKey = (plan: Array<Record<string, unknown>>) => {
        const text = Object.values(plan[0] ?? {}).find((value) => typeof value === 'string') as string | undefined;
        return /"key":\s*"([^"]+)"/.exec(text ?? '')?.[1] ?? 'none';
    };

    const timed = async (label: string, fn: () => Promise<unknown>) => {
        const t0 = performance.now();
        await fn();
        const ms = performance.now() - t0;
        console.log(`${label}: ${ms.toFixed(0)} ms`);
        return ms;
    };

    it('filters by actor and date range in under a second, on the (actorId, at) index', async () => {
        const ms = await timed('actor + date range', () =>
            query.page(query.parse({ actorId: actors[3], from: '2024-01-01T00:00:00Z', to: '2024-06-30T23:59:59Z', limit: 50 })),
        );
        expect(ms).toBeLessThan(1000);
        const plan = await prisma.$queryRawUnsafe<Array<Record<string, unknown>>>(
            `EXPLAIN FORMAT=JSON SELECT id FROM audit_events WHERE actorId = ? AND at BETWEEN ? AND ? ORDER BY at DESC, id DESC LIMIT 51`,
            actors[3],
            new Date('2024-01-01'),
            new Date('2024-06-30'),
        );
        expect(usedKey(plan)).toMatch(/actorId/i);
    });

    it('filters by action and item in under a second, on the (targetType, targetId, at) index', async () => {
        const ms = await timed('item history', () => query.page(query.parse({ targetType: 'lead', targetId: 't-42', limit: 50 })));
        expect(ms).toBeLessThan(1000);
        const plan = await prisma.$queryRawUnsafe<Array<Record<string, unknown>>>(
            `EXPLAIN FORMAT=JSON SELECT id FROM audit_events WHERE targetType = ? AND targetId = ? ORDER BY at DESC, id DESC LIMIT 51`,
            'lead',
            't-42',
        );
        expect(usedKey(plan)).toMatch(/targetType/i);
    });

    it('pages deep into the log in under a second', async () => {
        let cursor: string | undefined;
        for (let i = 0; i < 20; i++) cursor = (await query.page(query.parse({ cursor, limit: 100 }))).nextCursor ?? undefined;
        const ms = await timed('page 21 unfiltered', () => query.page(query.parse({ cursor, limit: 100 })));
        expect(ms).toBeLessThan(1000);
    });
});
