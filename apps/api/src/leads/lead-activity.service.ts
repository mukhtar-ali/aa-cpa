import { Injectable, NotFoundException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type { LeadActivityModel } from '@repo/shared';
import { PrismaService } from '@/prisma/prisma.service';

export interface LeadActor {
    id: string | null;
    name: string;
}

export interface LeadActivityInput {
    leadId: string;
    type: LeadActivityModel['type'];
    from?: string | null;
    to?: string | null;
    at?: Date;
}

interface StoredNote {
    authorId?: string;
    body: string;
    at: string;
}

/** A lead's history (feature 005, Story 6): who changed the status or assignee, added a note or followed up, and when. */
@Injectable()
export class LeadActivityService {
    constructor(private readonly prisma: PrismaService) {}

    async actorFor(userId: string | undefined): Promise<LeadActor> {
        const user = userId
            ? await this.prisma.user.findUnique({ where: { id: userId }, select: { fullName: true, username: true } })
            : null;
        return { id: user ? (userId as string) : null, name: (user?.fullName || user?.username || 'Staff').slice(0, 100) };
    }

    async log(actor: LeadActor, input: LeadActivityInput, tx?: Prisma.TransactionClient): Promise<void> {
        await (tx ?? this.prisma).leadActivity.create({
            data: {
                leadId: input.leadId,
                type: input.type,
                from: input.from ?? null,
                to: input.to ?? null,
                actorId: actor.id,
                actorName: actor.name,
                ...(input.at ? { at: input.at } : {}),
            },
        });
    }

    /**
     * Newest first. A note's text lives in `Contact.notes`: a note row only adds the author's name as it was then, and
     * notes written before the history existed are shown from the notes alone.
     */
    async listForLead(leadId: string): Promise<LeadActivityModel[]> {
        const lead = await this.prisma.contact.findUnique({ where: { id: leadId }, select: { notes: true, isDeleted: true } });
        if (!lead || lead.isDeleted) throw new NotFoundException(`Lead not found: ${leadId}`);

        const rows = await this.prisma.leadActivity.findMany({ where: { leadId }, orderBy: [{ at: 'desc' }, { id: 'desc' }] });
        const notes = (Array.isArray(lead.notes) ? lead.notes : []) as unknown as StoredNote[];

        const userIds = [
            ...notes.map((note) => note.authorId),
            ...rows.filter((row) => row.type === 'assignment').flatMap((row) => [row.from, row.to]),
        ].filter((id): id is string => Boolean(id));
        const users = userIds.length
            ? await this.prisma.user.findMany({ where: { id: { in: [...new Set(userIds)] } }, select: { id: true, fullName: true, username: true } })
            : [];
        const names = new Map(users.map((user) => [user.id, user.fullName || user.username]));
        const nameOf = (id: string | null) => (id ? (names.get(id) ?? 'Removed user') : undefined);

        const noteRows = rows.filter((row) => row.type === 'note');
        const matched = new Set<string>();
        const noteEntries: LeadActivityModel[] = notes.map((note, index) => {
            const row = noteRows.find((r) => !matched.has(r.id) && r.at.toISOString() === note.at && r.actorId === (note.authorId ?? null));
            if (row) matched.add(row.id);
            return {
                id: row?.id ?? `note-${index}`,
                type: 'note',
                from: null,
                to: null,
                body: note.body,
                actorName: row?.actorName ?? (note.authorId ? names.get(note.authorId) : undefined) ?? 'Staff',
                at: note.at,
            };
        });

        const others: LeadActivityModel[] = rows
            .filter((row) => row.type !== 'note')
            .map((row) => ({
                id: row.id,
                type: row.type,
                from: row.from,
                to: row.to,
                ...(row.type === 'assignment' ? { fromName: nameOf(row.from), toName: nameOf(row.to) } : {}),
                actorName: row.actorName,
                at: row.at.toISOString(),
            }));

        return [...others, ...noteEntries].sort((a, b) => String(b.at).localeCompare(String(a.at)));
    }
}
