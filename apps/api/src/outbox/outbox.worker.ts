import { Injectable, Logger } from '@nestjs/common';
import { Interval } from '@nestjs/schedule';
import { PrismaService } from '@/prisma/prisma.service';
import { EmailService } from '@/email/email.service';
import { customEnv } from '@/config/custom-env';

/** Exponential backoff in minutes: 1 min, 5 min, 15 min, 60 min, 6 hours */
export const BACKOFF_MINUTES = [1, 5, 15, 60, 360];
export const MAX_OUTBOX_ATTEMPTS = 6;
/**
 * A message still marked "sending" after this long was cut off, most likely because the API stopped. It goes back in the queue,
 * so an email whose delivery was not yet recorded can arrive twice. Longer than a batch should take: another instance may
 * still be working on it.
 */
export const INTERRUPTED_AFTER_MS = 15 * 60_000;

/** Page refreshes are merged before sending, so a long backlog costs no more than a few requests. */
const REVALIDATE_BATCH = 1000;
/** What the website accepts in one request, and the shape of a name it accepts (apps/web/app/api/revalidate). */
const TAGS_PER_REQUEST = 50;
const WEB_TAG = /^[a-z]+(:[a-z0-9-]+)?$/;
const REVALIDATE_TIMEOUT_MS = 10_000;

/** Page refreshes and emails are queued in one table and processed apart, so slow mail cannot hold pages back. */
type Lane = 'revalidate' | 'email';

@Injectable()
export class OutboxWorker {
    private readonly logger = new Logger(OutboxWorker.name);
    private readonly busy = new Set<Lane>();
    /** Claims run one at a time: two transactions locking the same index range could deadlock. */
    private claiming: Promise<unknown> = Promise.resolve();

    constructor(
        private readonly prisma: PrismaService,
        private readonly emailService: EmailService,
    ) {}

    @Interval(30_000)
    async handleInterval(): Promise<void> {
        await this.processBatch();
    }

    /** Sends what is due: every waiting page refresh and up to `emailBatch` emails. Returns how many messages were handled. */
    async processBatch(emailBatch = 10): Promise<number> {
        const [pages, emails] = await Promise.all([
            this.inLane('revalidate', () => this.refreshPages()),
            this.inLane('email', () => this.sendEmails(emailBatch)),
        ]);
        return pages + emails;
    }

    /** One run of a lane at a time; a failure is logged and the next run tries again. */
    private async inLane(lane: Lane, work: () => Promise<number>): Promise<number> {
        if (this.busy.has(lane)) return 0;
        this.busy.add(lane);
        try {
            return await work();
        } catch (err) {
            this.logger.error({ err, lane }, 'Outbox batch processing error');
            return 0;
        } finally {
            this.busy.delete(lane);
        }
    }

    /** Marks due rows of one lane as "sending" and returns them, after re-queueing any that were cut off earlier. */
    private claim(lane: Lane, limit: number): Promise<any[]> {
        const claimed = this.claiming.then(async () => {
            await this.releaseInterrupted(lane);
            // FOR UPDATE SKIP LOCKED keeps two API instances from taking the same row.
            return this.prisma.$transaction(async (tx: any) => {
                const rawIds: { id: string }[] = await tx.$queryRawUnsafe(
                    `SELECT id FROM email_outbox WHERE status = 'pending' AND nextAttemptAt <= ? AND kind = ? ORDER BY nextAttemptAt ASC LIMIT ? FOR UPDATE SKIP LOCKED`,
                    new Date(),
                    lane,
                    limit,
                );

                if (!rawIds || rawIds.length === 0) {
                    return [];
                }

                const ids = rawIds.map((r) => r.id);
                await tx.emailOutbox.updateMany({
                    where: { id: { in: ids } },
                    data: { status: 'sending' },
                });

                return tx.emailOutbox.findMany({
                    where: { id: { in: ids } },
                });
            }) as Promise<any[]>;
        });
        this.claiming = claimed.catch(() => undefined);
        return claimed;
    }

    /** Being cut off counts as a try, so a message that stops the API every time is given up on in the end. */
    private async releaseInterrupted(lane: Lane): Promise<void> {
        const cutOff = { kind: lane, status: 'sending' as const, updatedAt: { lt: new Date(Date.now() - INTERRUPTED_AFTER_MS) } };
        const lastError = 'Interrupted while sending';

        await this.prisma.emailOutbox.updateMany({
            where: { ...cutOff, attempts: { gte: MAX_OUTBOX_ATTEMPTS - 1 } },
            data: { status: 'failed', attempts: { increment: 1 }, lastError },
        });
        await this.prisma.emailOutbox.updateMany({
            where: { ...cutOff, attempts: { lt: MAX_OUTBOX_ATTEMPTS - 1 } },
            data: { status: 'pending', attempts: { increment: 1 }, nextAttemptAt: new Date(), lastError },
        });
    }

    private async refreshPages(): Promise<number> {
        const rows = await this.claim('revalidate', REVALIDATE_BATCH);
        if (rows.length === 0) return 0;

        const wanted: unknown[] = [...new Set(rows.flatMap((row) => (row.payload as any)?.tags ?? []))];
        const tags = wanted.filter((tag): tag is string => typeof tag === 'string' && WEB_TAG.test(tag));
        if (tags.length < wanted.length) {
            // One refused name would make the website reject the whole request, and with it everyone else's refresh.
            this.logger.warn({ skipped: wanted.filter((tag) => !tags.includes(tag as string)) }, 'Skipped cache tags the website does not accept');
        }

        try {
            for (let i = 0; i < tags.length; i += TAGS_PER_REQUEST) {
                await this.dispatchRevalidate({ tags: tags.slice(i, i + TAGS_PER_REQUEST) });
            }
            await this.prisma.emailOutbox.updateMany({
                where: { id: { in: rows.map((row) => row.id) } },
                data: { status: 'sent', attempts: { increment: 1 }, sentAt: new Date(), lastError: null },
            });
        } catch (err) {
            for (const row of rows) await this.recordFailure(row, err);
        }
        return rows.length;
    }

    private async sendEmails(limit: number): Promise<number> {
        const rows = await this.claim('email', limit);

        for (const row of rows) {
            try {
                await this.dispatchEmail(row);
                await this.prisma.emailOutbox.update({
                    where: { id: row.id },
                    data: {
                        status: 'sent',
                        attempts: (row.attempts ?? 0) + 1,
                        sentAt: new Date(),
                        lastError: null,
                    },
                });
            } catch (err) {
                await this.recordFailure(row, err);
            }
        }

        return rows.length;
    }

    /** Back in the queue with a longer wait, or "failed" after the last try. */
    private async recordFailure(row: any, err: any): Promise<void> {
        const attemptNumber = (row.attempts ?? 0) + 1;
        const errorMessage = err?.message || String(err);
        if (attemptNumber >= MAX_OUTBOX_ATTEMPTS) {
            await this.prisma.emailOutbox.update({
                where: { id: row.id },
                data: {
                    status: 'failed',
                    attempts: attemptNumber,
                    lastError: errorMessage,
                },
            });
            return;
        }

        const backoffMin = BACKOFF_MINUTES[attemptNumber - 1] ?? BACKOFF_MINUTES[BACKOFF_MINUTES.length - 1]!;
        await this.prisma.emailOutbox.update({
            where: { id: row.id },
            data: {
                status: 'pending',
                attempts: attemptNumber,
                lastError: errorMessage,
                nextAttemptAt: new Date(Date.now() + backoffMin * 60_000),
            },
        });
    }

    private async dispatchEmail(row: any): Promise<void> {
        const langSuffix = String(row.language || 'ar').toLowerCase() === 'en' ? 'en' : 'ar';
        const baseTemplate = String(row.template || 'lead-ack');
        const templateName =
            baseTemplate.endsWith('.ar') || baseTemplate.endsWith('.en')
                ? baseTemplate
                : `${baseTemplate}.${langSuffix}`;

        const payload = (row.payload as Record<string, any>) ?? {};
        const subject =
            payload.subject ||
            (langSuffix === 'en'
                ? 'Notification from Abdulrahman Al-Shabibshiri Professional Consulting'
                : 'إشعار من عبدالرحمن الشبيبشيري للاستشارات المهنية');

        await this.emailService.sendEmail(row.to, subject, templateName, payload);
    }

    async dispatchRevalidate(payload: any): Promise<void> {
        const url = customEnv.WEB_REVALIDATE_URL;
        if (!url) {
            return;
        }

        const res = await fetch(url, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'x-revalidate-secret': customEnv.WEB_REVALIDATE_SECRET || '',
            },
            body: JSON.stringify(payload ?? {}),
            // A website that never answers must not hold the queue.
            signal: AbortSignal.timeout(REVALIDATE_TIMEOUT_MS),
        });

        if (!res.ok) {
            throw new Error(`Revalidate failed with HTTP ${res.status}`);
        }
    }
}
