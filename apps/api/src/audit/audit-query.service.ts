import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AuditQuerySchema, type AuditEvent, type AuditPage, type AuditQuery } from '@repo/shared';
import { PrismaService } from '@/prisma/prisma.service';

interface Cursor {
    at: Date;
    id: string;
}

const SIGN_IN_ACTIONS = new Set(['auth.sign_in.success', 'auth.sign_in.failure']);
const LOGIN_PREFIX = 'login:';

export function encodeCursor(cursor: Cursor): string {
    return Buffer.from(`${cursor.at.toISOString()}|${cursor.id}`).toString('base64url');
}

export function decodeCursor(raw?: string): Cursor | null {
    if (!raw) return null;
    const [at, id] = Buffer.from(raw, 'base64url').toString('utf8').split('|');
    const date = at ? new Date(at) : null;
    if (!date || Number.isNaN(date.getTime()) || !id) throw new BadRequestException('Invalid cursor');
    return { at: date, id };
}

/** Newest first, ties broken by id: `a` comes before `b`. */
function newerFirst(a: { at: Date; id: string }, b: { at: Date; id: string }): number {
    const diff = b.at.getTime() - a.at.getTime();
    return diff !== 0 ? diff : b.id < a.id ? -1 : b.id > a.id ? 1 : 0;
}

/**
 * Reads the Audit Log (FR-004, FR-005): `AuditEvent` rows plus sign-in attempts from `LoginAttempt` (research R2),
 * merged newest first with a cursor on (time, id). Sign-in attempts appear as `auth.sign_in.success|failure` with the
 * attempted email as label, so searching an email address finds them.
 */
@Injectable()
export class AuditQueryService {
    constructor(private readonly prisma: PrismaService) {}

    parse(raw: unknown): AuditQuery {
        const parsed = AuditQuerySchema.safeParse(raw ?? {});
        if (!parsed.success) throw new BadRequestException({ message: 'Invalid audit query', errors: parsed.error.issues });
        return parsed.data;
    }

    async page(query: AuditQuery): Promise<AuditPage> {
        const cursor = decodeCursor(query.cursor);
        const take = query.limit + 1;
        const [events, attempts] = await Promise.all([
            this.wantsEvents(query) ? this.events(query, cursor, take) : Promise.resolve([]),
            this.wantsSignIns(query) ? this.signIns(query, cursor, take) : Promise.resolve([]),
        ]);
        const merged = [...events, ...attempts].sort((a, b) => newerFirst(a.sort, b.sort));
        const items = merged.slice(0, query.limit);
        const last = items[items.length - 1];
        return {
            items: items.map((item) => item.event),
            nextCursor: merged.length > query.limit && last ? encodeCursor(last.sort) : null,
        };
    }

    async byId(id: string): Promise<AuditEvent> {
        if (id.startsWith(LOGIN_PREFIX)) {
            const row = await this.prisma.loginAttempt.findUnique({
                where: { id: id.slice(LOGIN_PREFIX.length) },
                include: { user: { select: { fullName: true } } },
            });
            if (!row) throw new NotFoundException('Audit event not found');
            return this.fromLoginAttempt(row).event;
        }
        const row = await this.prisma.auditEvent.findUnique({ where: { id } });
        if (!row) throw new NotFoundException('Audit event not found');
        return this.fromAuditEvent(row).event;
    }

    /** Every matching event, newest first, in pages (for the CSV export). */
    async *all(query: AuditQuery): AsyncGenerator<AuditEvent> {
        let cursor: string | undefined;
        do {
            const result = await this.page({ ...query, limit: 100, cursor });
            yield* result.items;
            cursor = result.nextCursor ?? undefined;
        } while (cursor);
    }

    private wantsEvents(query: AuditQuery): boolean {
        return !query.action || !SIGN_IN_ACTIONS.has(query.action);
    }

    private wantsSignIns(query: AuditQuery): boolean {
        if (query.action && !SIGN_IN_ACTIONS.has(query.action)) return false;
        if (query.targetType && query.targetType !== 'user') return false;
        return true;
    }

    private range(query: AuditQuery, field: string): Record<string, unknown> {
        if (!query.from && !query.to) return {};
        return { [field]: { ...(query.from ? { gte: new Date(query.from) } : {}), ...(query.to ? { lte: new Date(query.to) } : {}) } };
    }

    /**
     * Rows that come after the cursor in (time desc, API id desc) order. API ids of sign-ins are "login:<uuid>", which
     * sort after every plain uuid (hex digits and "-" sort before "l"), so at an equal time a sign-in cursor admits every
     * audit event and an audit cursor admits no sign-in.
     */
    private before(cursor: Cursor | null, field: string, source: 'event' | 'login'): Record<string, unknown>[] {
        if (!cursor) return [];
        const cursorIsLogin = cursor.id.startsWith(LOGIN_PREFIX);
        const earlier = { [field]: { lt: cursor.at } };
        if (source === 'event') {
            return [cursorIsLogin ? { [field]: { lte: cursor.at } } : { OR: [earlier, { [field]: cursor.at, id: { lt: cursor.id } }] }];
        }
        if (!cursorIsLogin) return [earlier];
        return [{ OR: [earlier, { [field]: cursor.at, id: { lt: cursor.id.slice(LOGIN_PREFIX.length) } }] }];
    }

    private async events(query: AuditQuery, cursor: Cursor | null, take: number) {
        const where: Prisma.AuditEventWhereInput = {
            AND: [
                query.actorId ? { actorId: query.actorId } : {},
                query.action ? { action: query.action } : {},
                query.targetType ? { targetType: query.targetType } : {},
                query.targetId ? { targetId: query.targetId } : {},
                query.q ? { targetLabel: { contains: query.q } } : {},
                this.range(query, 'at'),
                ...(this.before(cursor, 'at', 'event') as Prisma.AuditEventWhereInput[]),
            ],
        };
        const rows = await this.prisma.auditEvent.findMany({ where, orderBy: [{ at: 'desc' }, { id: 'desc' }], take });
        return rows.map((row) => this.fromAuditEvent(row));
    }

    private async signIns(query: AuditQuery, cursor: Cursor | null, take: number) {
        const where: Prisma.LoginAttemptWhereInput = {
            AND: [
                query.actorId ? { userId: query.actorId } : {},
                query.targetId ? { userId: query.targetId } : {},
                query.action ? { success: query.action === 'auth.sign_in.success' } : {},
                query.q ? { email: { contains: query.q } } : {},
                this.range(query, 'createdAt'),
                ...(this.before(cursor, 'createdAt', 'login') as Prisma.LoginAttemptWhereInput[]),
            ],
        };
        const rows = await this.prisma.loginAttempt.findMany({
            where,
            orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
            take,
            include: { user: { select: { fullName: true } } },
        });
        return rows.map((row) => this.fromLoginAttempt(row));
    }

    private fromAuditEvent(row: Prisma.AuditEventGetPayload<object>) {
        const event: AuditEvent = {
            id: row.id,
            at: row.at.toISOString(),
            actorId: row.actorId,
            actorName: row.actorName,
            actorKind: row.actorKind,
            action: row.action as AuditEvent['action'],
            targetType: row.targetType as AuditEvent['targetType'],
            targetId: row.targetId,
            targetLabel: row.targetLabel,
            changes: (row.changes as AuditEvent['changes']) ?? null,
            meta: (row.meta as AuditEvent['meta']) ?? null,
            ipAddress: row.ipAddress,
        };
        return { sort: { at: row.at, id: row.id }, event };
    }

    private fromLoginAttempt(row: Prisma.LoginAttemptGetPayload<{ include: { user: { select: { fullName: true } } } }>) {
        const event: AuditEvent = {
            id: `${LOGIN_PREFIX}${row.id}`,
            at: row.createdAt.toISOString(),
            actorId: row.userId,
            actorName: row.user?.fullName ?? row.email,
            actorKind: row.userId ? 'user' : 'anonymous',
            action: row.success ? 'auth.sign_in.success' : 'auth.sign_in.failure',
            targetType: 'user',
            targetId: row.userId,
            targetLabel: row.email,
            changes: null,
            meta: row.failureReason ? { failureReason: row.failureReason } : null,
            ipAddress: row.ipAddress,
        };
        return { sort: { at: row.createdAt, id: `${LOGIN_PREFIX}${row.id}` }, event };
    }
}
