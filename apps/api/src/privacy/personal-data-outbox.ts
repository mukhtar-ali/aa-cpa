import type { Prisma } from '@prisma/client';

/**
 * The queued and sent emails that hold one person's data (ADM-03): emails addressed to them, and staff notifications
 * and acknowledgements that carry their email, lead id or application id in the payload. Erasure and deletion must
 * remove these too: a staff email keeps name, email, mobile and the message or motivation.
 *
 * Acknowledgements queued before 2026-12-03 carry no record id; they are still found by `to` when erasing by email.
 */
export function outboxWhereForPerson(subject: {
    email?: string;
    leadIds?: string[];
    applicationIds?: string[];
}): Prisma.EmailOutboxWhereInput | null {
    const or: Prisma.EmailOutboxWhereInput[] = [];
    if (subject.email) {
        or.push({ to: subject.email });
        or.push({ payload: { path: '$.email', equals: subject.email } });
    }
    for (const id of subject.leadIds ?? []) or.push({ payload: { path: '$.leadId', equals: id } });
    for (const id of subject.applicationIds ?? []) or.push({ payload: { path: '$.applicationId', equals: id } });
    return or.length > 0 ? { OR: or } : null;
}

/** How far apart an application and its acknowledgement can be created: both are written in one transaction. */
export const ACK_MATCH_WINDOW_MS = 5_000;

interface OutboxFinder {
    findMany(args: {
        where: Prisma.EmailOutboxWhereInput;
        select: { id: true; payload: true };
    }): Promise<{ id: string; payload: unknown }[]>;
}

/**
 * Acknowledgement emails queued before they carried an `applicationId` (before 2026-12-03) can only be tied to their
 * application by recipient and time: the application and its acknowledgement are created in the same transaction.
 * Returns the ids of `application-ack` rows sent to the applicant within ACK_MATCH_WINDOW_MS of the application's
 * creation that carry no application id. Newer emails to the same address (a later application, an enquiry) fall
 * outside the window or carry their own id, so they are left alone.
 */
export async function legacyApplicationAckIds(
    outbox: OutboxFinder,
    applications: { email: string; createdAt: Date }[],
): Promise<string[]> {
    if (applications.length === 0) return [];
    const rows = await outbox.findMany({
        where: {
            template: 'application-ack',
            OR: applications.map((app) => ({
                to: app.email,
                createdAt: {
                    gte: new Date(app.createdAt.getTime() - ACK_MATCH_WINDOW_MS),
                    lte: new Date(app.createdAt.getTime() + ACK_MATCH_WINDOW_MS),
                },
            })),
        },
        select: { id: true, payload: true },
    });
    return rows
        .filter((row) => !(row.payload as { applicationId?: unknown } | null)?.applicationId)
        .map((row) => row.id);
}
