import { customEnv } from '@/config/custom-env';
import { OutboxWorker, BACKOFF_MINUTES, MAX_OUTBOX_ATTEMPTS, INTERRUPTED_AFTER_MS } from './outbox.worker';
import { OutboxService } from './outbox.service';
import { tagsForEntity } from './revalidate';

describe('OutboxWorker & OutboxService', () => {
    let worker: OutboxWorker;
    let outboxService: OutboxService;
    let prisma: any;
    let emailService: any;

    /** The queue holds these rows: each kind is claimed on its own. */
    const queue = (rows: any[]) => {
        prisma.$queryRawUnsafe.mockImplementation(async (_sql: string, _now: Date, kind: string, limit: number) =>
            rows.filter((r) => r.kind === kind).slice(0, limit).map((r) => ({ id: r.id })),
        );
        prisma.emailOutbox.findMany.mockImplementation(async ({ where }: any) => rows.filter((r) => where.id.in.includes(r.id)));
    };

    beforeEach(() => {
        prisma = {
            $transaction: jest.fn().mockImplementation(async (fn: any) => fn(prisma)),
            $queryRawUnsafe: jest.fn(),
            emailOutbox: {
                findMany: jest.fn(),
                findUnique: jest.fn(),
                update: jest.fn(),
                updateMany: jest.fn(),
                create: jest.fn(),
            },
        };
        emailService = {
            sendTemplateEmail: jest.fn(),
            sendEmail: jest.fn(),
        };
        outboxService = new OutboxService(prisma);
        worker = new OutboxWorker(prisma, emailService);
    });

    it('uses the expected exponential backoff schedule [1, 5, 15, 60, 360] minutes and max 6 attempts', () => {
        expect(BACKOFF_MINUTES).toEqual([1, 5, 15, 60, 360]);
        expect(MAX_OUTBOX_ATTEMPTS).toBe(6);
    });

    it('claims pending due rows with FOR UPDATE SKIP LOCKED and marks sent on success', async () => {
        const row = {
            id: 'out-1',
            kind: 'email',
            template: 'lead-ack',
            to: 'client@example.com',
            language: 'ar',
            payload: { fullName: 'أحمد' },
            status: 'pending',
            attempts: 0,
        };
        queue([row]);
        emailService.sendEmail.mockResolvedValue(undefined);

        await worker.processBatch();

        expect(prisma.$queryRawUnsafe).toHaveBeenCalledWith(
            expect.stringContaining('FOR UPDATE SKIP LOCKED'),
            expect.any(Date),
            'email',
            10,
        );
        expect(emailService.sendEmail).toHaveBeenCalledTimes(1);
        expect(prisma.emailOutbox.update).toHaveBeenCalledWith(
            expect.objectContaining({
                where: { id: 'out-1' },
                data: expect.objectContaining({
                    status: 'sent',
                    attempts: 1,
                    sentAt: expect.any(Date),
                }),
            }),
        );
    });

    it('schedules retry with backoff on transient failure when attempts < 6', async () => {
        const row = {
            id: 'out-2',
            kind: 'email',
            template: 'lead-staff',
            to: 'staff@example.com',
            language: 'ar',
            payload: {},
            status: 'pending',
            attempts: 1, // this will be attempt #2 -> backoff index 1 = 5 min
        };
        queue([row]);
        emailService.sendEmail.mockRejectedValue(new Error('SMTP timeout'));

        const before = Date.now();
        await worker.processBatch();

        expect(prisma.emailOutbox.update).toHaveBeenCalledWith(
            expect.objectContaining({
                where: { id: 'out-2' },
                data: expect.objectContaining({
                    status: 'pending',
                    attempts: 2,
                    lastError: 'SMTP timeout',
                    nextAttemptAt: expect.any(Date),
                }),
            }),
        );

        const updateCall = prisma.emailOutbox.update.mock.calls[0][0];
        const scheduledMs = updateCall.data.nextAttemptAt.getTime() - before;
        // 5 minutes = 300,000 ms
        expect(scheduledMs).toBeGreaterThanOrEqual(295_000);
        expect(scheduledMs).toBeLessThanOrEqual(305_000);
    });

    it('marks row as failed permanently when attempts reach 6', async () => {
        const row = {
            id: 'out-3',
            kind: 'email',
            template: 'lead-staff',
            to: 'staff@example.com',
            language: 'ar',
            payload: {},
            status: 'pending',
            attempts: 5, // this will be attempt #6 -> max attempts reached
        };
        queue([row]);
        emailService.sendEmail.mockRejectedValue(new Error('Permanent SMTP failure'));

        await worker.processBatch();

        expect(prisma.emailOutbox.update).toHaveBeenCalledWith(
            expect.objectContaining({
                where: { id: 'out-3' },
                data: expect.objectContaining({
                    status: 'failed',
                    attempts: 6,
                    lastError: 'Permanent SMTP failure',
                }),
            }),
        );
    });

    describe('page refreshes', () => {
        const refresh = (n: number, tags: string[], attempts = 0) => ({ id: `r-${n}`, kind: 'revalidate', payload: { tags }, status: 'pending', attempts });
        let fetchMock: jest.SpyInstance;
        const sentTags = () => fetchMock.mock.calls.map((call) => JSON.parse(call[1].body).tags as string[]);
        const original = { url: customEnv.WEB_REVALIDATE_URL };

        beforeEach(() => {
            (customEnv as any).WEB_REVALIDATE_URL = 'http://web.test/api/revalidate';
            fetchMock = jest.spyOn(global, 'fetch').mockResolvedValue({ ok: true, status: 200 } as Response);
        });
        afterEach(() => {
            (customEnv as any).WEB_REVALIDATE_URL = original.url;
            fetchMock.mockRestore();
        });

        it('sends everything waiting in one go, each page once', async () => {
            queue(Array.from({ length: 200 }, (_, i) => refresh(i, ['page:home', i % 2 ? 'services' : 'articles'])));

            expect(await worker.processBatch()).toBe(200);

            expect(sentTags()).toEqual([['page:home', 'articles', 'services']]);
            expect(prisma.emailOutbox.updateMany).toHaveBeenCalledWith(
                expect.objectContaining({
                    where: { id: { in: expect.arrayContaining(['r-0', 'r-199']) } },
                    data: expect.objectContaining({ status: 'sent', attempts: { increment: 1 }, sentAt: expect.any(Date) }),
                }),
            );
        });

        it('splits more pages than the website accepts in one request', async () => {
            queue(Array.from({ length: 120 }, (_, i) => refresh(i, [`service:s-${i}`])));

            await worker.processBatch();

            expect(sentTags().map((tags) => tags.length)).toEqual([50, 50, 20]);
        });

        it('leaves out a name the website would refuse instead of holding back the others', async () => {
            queue([refresh(1, ['article:news_1']), refresh(2, ['page:home'])]);

            await worker.processBatch();

            expect(sentTags()).toEqual([['page:home']]);
            expect(prisma.emailOutbox.updateMany).toHaveBeenCalledWith(expect.objectContaining({ where: { id: { in: ['r-1', 'r-2'] } } }));
        });

        it('keeps every refresh for a later try when the website is unreachable', async () => {
            queue([refresh(1, ['page:home']), refresh(2, ['services'], MAX_OUTBOX_ATTEMPTS - 1)]);
            fetchMock.mockRejectedValue(new Error('connect ECONNREFUSED'));

            await worker.processBatch();

            const updates = prisma.emailOutbox.update.mock.calls.map(([call]: any) => [call.where.id, call.data.status]);
            expect(updates).toEqual([
                ['r-1', 'pending'],
                ['r-2', 'failed'],
            ]);
        });

        it('does not wait behind an email that is still sending', async () => {
            let finish!: () => void;
            emailService.sendEmail.mockReturnValue(new Promise<void>((resolve) => (finish = resolve)));
            const rows = [{ id: 'm-1', kind: 'email', to: 'a@b.test', language: 'ar', payload: {}, attempts: 0 }];
            queue(rows);
            const slow = worker.processBatch();
            await new Promise((resolve) => setImmediate(resolve));

            rows.splice(0, 1, refresh(9, ['page:home']) as any);
            await worker.processBatch();

            expect(sentTags()).toEqual([['page:home']]);
            expect(emailService.sendEmail).toHaveBeenCalledTimes(1);
            finish();
            await slow;
        });
    });

    describe('messages cut off by a restart', () => {
        it.each(['email', 'revalidate'])('puts an old %s left in "sending" back in the queue, counting the try', async (kind) => {
            queue([]);
            const before = Date.now();

            await worker.processBatch();

            const [released] = prisma.emailOutbox.updateMany.mock.calls
                .map(([call]: any) => call)
                .filter((call: any) => call.where.kind === kind && call.data.status === 'pending');
            expect(released.where).toMatchObject({ status: 'sending', attempts: { lt: MAX_OUTBOX_ATTEMPTS - 1 } });
            expect(released.data).toMatchObject({ attempts: { increment: 1 }, nextAttemptAt: expect.any(Date) });
            expect(before - released.where.updatedAt.lt.getTime()).toBeGreaterThanOrEqual(INTERRUPTED_AFTER_MS - 5000);
        });

        it('gives up on one that has been cut off too often', async () => {
            queue([]);

            await worker.processBatch();

            expect(prisma.emailOutbox.updateMany).toHaveBeenCalledWith(
                expect.objectContaining({
                    where: expect.objectContaining({ status: 'sending', attempts: { gte: MAX_OUTBOX_ATTEMPTS - 1 } }),
                    data: expect.objectContaining({ status: 'failed' }),
                }),
            );
        });
    });

    it('computes revalidation tags for service, sector, article, job, and section', () => {
        expect(tagsForEntity('service', 'external-audit')).toEqual(
            expect.arrayContaining(['services', 'service:external-audit', 'page:home', 'page:services', 'chrome']),
        );
        expect(tagsForEntity('article', 'zakat-guide')).toEqual(
            expect.arrayContaining(['articles', 'article:zakat-guide', 'page:home', 'page:articles']),
        );
    });
});
