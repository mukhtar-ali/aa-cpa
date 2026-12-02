import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@/prisma/prisma.service';
import { enqueueRevalidate } from './revalidate';
import { deliveryRecipient, deliveryTypeLabel, describeDeliveryError } from './delivery-view';

export interface EnqueueEmailInput {
    template: string;
    to: string;
    language: 'ar' | 'en';
    payload: Record<string, any>;
}

export const OUTBOX_STATUSES = ['pending', 'sending', 'sent', 'failed'] as const;
type OutboxStatusName = (typeof OUTBOX_STATUSES)[number];

@Injectable()
export class OutboxService {
    constructor(private readonly prisma: PrismaService) {}

    async enqueueEmail(input: EnqueueEmailInput, tx: any = this.prisma) {
        return tx.emailOutbox.create({
            data: {
                kind: 'email',
                template: input.template,
                to: input.to,
                language: input.language as any,
                payload: input.payload,
                status: 'pending',
                attempts: 0,
                nextAttemptAt: new Date(),
            },
        });
    }

    async enqueueRevalidate(tags: string[], tx: any = this.prisma) {
        await enqueueRevalidate(tx, tags);
    }

    /**
     * Email delivery for the admin (ADM-20): status, recipient, template, subject, attempts and the last error. The
     * payload itself is NOT returned: it holds applicants' motivations and enquiry messages, which this screen's
     * permission (settings.notifications) does not cover.
     */
    async listAdmin(status?: string) {
        if (status && !OUTBOX_STATUSES.includes(status as OutboxStatusName)) {
            throw new BadRequestException(`status must be one of ${OUTBOX_STATUSES.join(', ')}`);
        }
        // Emails only: the same table also queues the website's page refreshes, which are not deliveries.
        const where: any = { kind: 'email', ...(status ? { status } : {}) };
        const [rows, grouped] = await Promise.all([
            this.prisma.emailOutbox.findMany({
                where,
                orderBy: { createdAt: 'desc' },
                take: 100,
                select: {
                    id: true, template: true, to: true, language: true, status: true, attempts: true,
                    nextAttemptAt: true, lastError: true, sentAt: true, createdAt: true,
                },
            }),
            this.prisma.emailOutbox.groupBy({ by: ['status'], where: { kind: 'email' }, _count: { _all: true } }),
        ]);
        const counts = Object.fromEntries(OUTBOX_STATUSES.map((name) => [name, 0])) as Record<OutboxStatusName, number>;
        for (const row of grouped as { status: OutboxStatusName; _count: { _all: number } }[]) counts[row.status] = row._count._all;
        // No subject (it names applicants and enquirers), no raw error text (mail servers quote addresses).
        const items = rows.map(({ lastError, to, ...row }) => ({
            ...row,
            type: deliveryTypeLabel(row.template),
            to: deliveryRecipient(row.template, to),
            error: describeDeliveryError(lastError),
        }));
        return { items, counts };
    }

    /** Puts a failed (or stuck pending) email back in the queue. A sent or sending email is never re-sent. */
    async retry(id: string) {
        const row = await this.prisma.emailOutbox.findUnique({ where: { id } });
        if (!row) {
            throw new NotFoundException(`Outbox row not found: ${id}`);
        }
        if (row.status !== 'failed' && row.status !== 'pending') {
            throw new BadRequestException(`Only failed or pending emails can be retried (this one is ${row.status})`);
        }

        await this.prisma.emailOutbox.update({
            where: { id },
            data: {
                status: 'pending',
                attempts: 0,
                nextAttemptAt: new Date(),
                lastError: null,
            },
        });
        return { ok: true };
    }
}
