import { BadRequestException } from '@nestjs/common';
import { OutboxService } from './outbox.service';
import { deliveryRecipient, describeDeliveryError } from './delivery-view';

// ADM-20: the delivery screen must show what kind of email failed and why, without the people it is about.
describe('OutboxService admin list and retry', () => {
    const rows = [
        { id: 'e1', template: 'application-staff', to: 'hr@firm.sa', status: 'failed', attempts: 6, createdAt: new Date(), lastError: '550 5.1.1 <سارة.الحربي@gmail.com>: Recipient address rejected: user unknown' },
        { id: 'e2', template: 'lead-ack', to: 'sara.harbi@gmail.com', status: 'failed', attempts: 6, createdAt: new Date(), lastError: 'connect ECONNREFUSED 127.0.0.1:587' },
    ];
    const setup = (row?: unknown) => {
        const prisma: any = {
            emailOutbox: {
                findMany: jest.fn().mockResolvedValue(rows),
                groupBy: jest.fn().mockResolvedValue([{ status: 'failed', _count: { _all: 2 } }]),
                findUnique: jest.fn().mockResolvedValue(row),
                update: jest.fn().mockResolvedValue({}),
            },
        };
        return { prisma, service: new OutboxService(prisma) };
    };

    it('lists the email type, a masked public recipient and an error category, never names, subjects or raw errors', async () => {
        const { prisma, service } = setup();
        const res: any = await service.listAdmin('failed');
        const query = prisma.emailOutbox.findMany.mock.calls[0][0];
        expect(query.where).toEqual({ kind: 'email', status: 'failed' });
        expect(query.select.payload).toBeUndefined();
        expect(res.items[0]).toMatchObject({ type: 'Staff notification: new job application', to: 'hr@firm.sa', error: 'Recipient address rejected (550)' });
        expect(res.items[1]).toMatchObject({ type: 'Receipt to enquirer', to: 's•••@gmail.com', error: 'Mail server unreachable (ECONNREFUSED)' });
        const text = JSON.stringify(res);
        for (const leak of ['سارة', 'sara.harbi', 'subject', 'lastError', '127.0.0.1']) expect(text).not.toContain(leak);
        expect(res.counts).toEqual({ pending: 0, sending: 0, sent: 0, failed: 2 });
        expect(prisma.emailOutbox.groupBy.mock.calls[0][0].where).toEqual({ kind: 'email' });
    });

    it('refuses an unknown status filter', async () => {
        await expect(setup().service.listAdmin('lost')).rejects.toThrow(BadRequestException);
    });

    it('retries a failed email and refuses to re-send a sent one', async () => {
        const failed = setup({ id: 'e1', status: 'failed' });
        await expect(failed.service.retry('e1')).resolves.toEqual({ ok: true });
        const sent = setup({ id: 'e2', status: 'sent' });
        await expect(sent.service.retry('e2')).rejects.toThrow(BadRequestException);
        expect(sent.prisma.emailOutbox.update).not.toHaveBeenCalled();
    });
});

describe('describeDeliveryError', () => {
    it.each([
        ['Invalid login: 535-5.7.8 Username and Password not accepted for omar@firm.sa', 'Mail server sign-in failed (535)'],
        ['AggregateError', 'Mail server unreachable'],
        ['getaddrinfo ENOTFOUND smtp.firm.sa', 'Mail server unreachable (ENOTFOUND)'],
        ['554 5.7.1 Message rejected as spam: "طلب تواصل جديد من سارة"', 'Message rejected by the mail server (554)'],
        ['421 Try again later', 'Mail server busy, will retry (421)'],
        ['Missing helper: "fullName" in template lead-ack for Sara Al-Harbi', 'Email template error'],
        ['Interrupted while sending', 'Interrupted while sending'],
        ['Something odd happened to Sara Al-Harbi', 'Sending failed'],
    ])('%j → %j', (raw, shown) => {
        expect(describeDeliveryError(raw)).toBe(shown);
    });

    it('nothing to show when there is no error', () => {
        expect(describeDeliveryError(null)).toBeNull();
    });
});

describe('deliveryRecipient', () => {
    it('masks members of the public, keeps staff inboxes', () => {
        expect(deliveryRecipient('application-ack', 'omar@example.com')).toBe('o•••@example.com');
        expect(deliveryRecipient('lead-staff', 'info@firm.sa')).toBe('info@firm.sa');
    });
});
