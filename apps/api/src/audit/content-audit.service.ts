import { ConflictException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PermissionEnum as P, type AuditTargetType } from '@repo/shared';
import { PrismaService } from '@/prisma/prisma.service';
import { diffAllowed } from './audit-redaction';
import { AuditService } from './audit.service';
import { assertMayChangeLive } from './live-content';

export type ContentTargetType = Extract<
    AuditTargetType,
    | 'service'
    | 'sector'
    | 'article'
    | 'author'
    | 'article_category'
    | 'job'
    | 'job_department'
    | 'office'
    | 'testimonial'
    | 'client_logo'
    | 'credential'
    | 'faq'
>;

type Db = Prisma.TransactionClient | PrismaService;

/**
 * Prisma delegate, whether the model keeps its text in a `translations` table, the tick that lets someone change what
 * visitors see of it, and whether it can be a draft. Authors, categories and departments cannot: once they exist, the
 * website may be showing them.
 */
const MODELS: Record<ContentTargetType, { delegate: string; translations: boolean; publish: P; drafts: boolean }> = {
    service: { delegate: 'service', translations: true, publish: P.AdminPortalServicesPublish, drafts: true },
    sector: { delegate: 'sector', translations: true, publish: P.AdminPortalSectorsPublish, drafts: true },
    article: { delegate: 'news', translations: true, publish: P.AdminPortalNewsPublish, drafts: true },
    job: { delegate: 'job', translations: true, publish: P.AdminPortalCareersPublish, drafts: true },
    author: { delegate: 'author', translations: false, publish: P.AdminPortalNewsPublish, drafts: false },
    article_category: { delegate: 'articleCategory', translations: false, publish: P.AdminPortalNewsPublish, drafts: false },
    job_department: { delegate: 'jobDepartment', translations: false, publish: P.AdminPortalCareersPublish, drafts: false },
    office: { delegate: 'office', translations: false, publish: P.AdminPortalSiteContentPublish, drafts: true },
    testimonial: { delegate: 'testimonial', translations: false, publish: P.AdminPortalSiteContentPublish, drafts: true },
    client_logo: { delegate: 'clientLogo', translations: false, publish: P.AdminPortalSiteContentPublish, drafts: true },
    credential: { delegate: 'credential', translations: false, publish: P.AdminPortalSiteContentPublish, drafts: true },
    faq: { delegate: 'faqItem', translations: false, publish: P.AdminPortalSiteContentPublish, drafts: true },
};

export type ContentSnapshot = Record<string, unknown> | null;

type ReorderDelegate = {
    findMany: (args: unknown) => Promise<Array<{ id: string; order: number }>>;
    update: (args: unknown) => Promise<unknown>;
};

/**
 * Whether the editor's list is still the saved one: the same items, in an order the saved `order` values agree with.
 * Equal `order` values (never reordered) may be listed either way round, so a tie is not a conflict.
 */
function sameOrder(expected: string[], rows: Array<{ id: string; order: number }>): boolean {
    if (expected.length !== rows.length) return false;
    const orderOf = new Map(rows.map((row) => [row.id, row.order]));
    let previous = -Infinity;
    for (const id of expected) {
        const order = orderOf.get(id);
        if (order === undefined || order < previous) return false;
        previous = order;
    }
    return new Set(expected).size === expected.length;
}

/**
 * Content events for the audit trail (feature 005, FR-001/FR-002): a readable label and before/after values for every
 * content type. A snapshot flattens a record and its translations (`title.ar`, `title.en`, …) so the diff names fields
 * an editor recognises. Showing or hiding an item (`isPublished`) is recorded as publish/unpublish, so collections
 * without a separate publish action still produce those events.
 */
@Injectable()
export class ContentAuditService {
    private readonly logger = new Logger(ContentAuditService.name);

    constructor(
        private readonly prisma: PrismaService,
        private readonly audit: AuditService,
    ) {}

    async snapshot(type: ContentTargetType, id: string, db: Db = this.prisma): Promise<ContentSnapshot> {
        const model = MODELS[type];
        const delegate = (db as unknown as Record<string, { findUnique: (args: unknown) => Promise<any> }>)[model.delegate];
        const row = await delegate.findUnique({
            where: { id },
            ...(model.translations ? { include: { translations: true } } : {}),
        });
        if (!row) return null;
        const { translations, ...rest } = row as Record<string, unknown> & { translations?: Array<Record<string, unknown>> };
        const flat: Record<string, unknown> = { ...rest };
        for (const translation of translations ?? []) {
            const language = String(translation.language);
            for (const [key, value] of Object.entries(translation)) {
                if (['id', 'language', 'createdAt', 'updatedAt'].includes(key) || key.endsWith('Id')) continue;
                flat[`${key}.${language}`] = value;
            }
        }
        return flat;
    }

    /** Whether visitors may be seeing this item. */
    static isLive(type: ContentTargetType, snapshot: ContentSnapshot): boolean {
        if (!snapshot || snapshot.isDeleted === true) return false;
        return !MODELS[type].drafts || snapshot.isPublished === true;
    }

    static label(snapshot: ContentSnapshot, fallback: string): string {
        if (!snapshot) return fallback;
        const pick = (value: unknown): string | null => {
            if (typeof value === 'string' && value.trim()) return value;
            if (value && typeof value === 'object') {
                const multi = value as { ar?: unknown; en?: unknown };
                return pick(multi.ar) ?? pick(multi.en);
            }
            return null;
        };
        return (
            pick(snapshot['title.ar']) ??
            pick(snapshot['title.en']) ??
            pick(snapshot['name.ar']) ??
            pick(snapshot.title) ??
            pick(snapshot.name) ??
            pick(snapshot.question) ??
            pick(snapshot.city) ??
            pick(snapshot.slug) ??
            fallback
        );
    }

    /**
     * Events for one change. Fail-closed when `tx` is given (the caller's transaction rolls back if an event cannot be
     * written: use this for publish and delete). Without `tx` the change is already saved, so a failure is logged and
     * the write interceptor's generic event stands in (create and update).
     */
    async record(type: ContentTargetType, id: string, before: ContentSnapshot, after: ContentSnapshot, tx?: Prisma.TransactionClient) {
        const targetLabel = ContentAuditService.label(after ?? before, id);
        const events = this.eventsFor(type, before, after);
        const write = async () => {
            for (const event of events) {
                await this.audit.record({ ...event, targetType: type, targetId: id, targetLabel }, tx);
            }
        };
        if (tx) return write();
        await write().catch((err) => this.logger.error({ err, type, id }, 'Could not write the content audit event'));
    }

    /**
     * Runs one write and its audit events in a single transaction (fail-closed): snapshot, write, snapshot, record.
     * `id` is the target's id, or a function reading it from the write's result (creates).
     */
    async change<T>(type: ContentTargetType, id: string | ((result: NoInfer<T>) => string), run: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
        return this.prisma.$transaction(async (tx) => {
            const before = typeof id === 'string' ? await this.snapshot(type, id, tx) : null;
            // Refused before the write when the item is already on the website; after it (rolled back) when the write
            // would put it there.
            if (ContentAuditService.isLive(type, before)) assertMayChangeLive(MODELS[type].publish);
            const result = await run(tx);
            const targetId = typeof id === 'string' ? id : id(result);
            const after = await this.snapshot(type, targetId, tx);
            if (MODELS[type].drafts && ContentAuditService.isLive(type, after)) assertMayChangeLive(MODELS[type].publish);
            await this.record(type, targetId, before, after, tx);
            return result;
        });
    }

    /** `change` for a create: the target id is read from the created row. */
    async create<T extends { id: string } | null>(type: ContentTargetType, run: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
        return this.change<T>(type, (result) => {
            if (!result) throw new Error(`Created ${type} was not returned`);
            return result.id;
        }, run);
    }

    /**
     * Saves a new manual order for one collection (feature 005, Story 2) with its `content.reorder` event, in one
     * transaction. Only the items sent move; `where` limits the collection (FAQs: one scope). With `expected` (the ids
     * as the editor loaded them, published or not) a change made meanwhile is refused with 409 and the current ids, so
     * nobody's order is silently overwritten.
     */
    async reorder(
        type: ContentTargetType,
        items: Array<{ id: string; order: number }>,
        expected?: string[],
        where: Record<string, unknown> = {},
    ) {
        assertMayChangeLive(MODELS[type].publish);
        const delegate = (tx: Prisma.TransactionClient) =>
            (tx as unknown as Record<string, ReorderDelegate>)[MODELS[type].delegate];
        await this.prisma.$transaction(async (tx) => {
            const rows = await delegate(tx).findMany({
                where: { isDeleted: false, ...where },
                orderBy: [{ order: 'asc' }, { id: 'asc' }],
                select: { id: true, order: true },
            });
            const known = new Map(rows.map((row) => [row.id, row.order]));
            if (items.some((item) => !known.has(item.id))) throw new NotFoundException('One or more items were not found');
            if (expected && !sameOrder(expected, rows)) {
                throw new ConflictException({ message: 'The order changed while you were editing', currentIds: rows.map((row) => row.id) });
            }
            for (const item of items) {
                if (known.get(item.id) !== item.order) await delegate(tx).update({ where: { id: item.id }, data: { order: item.order } });
            }
            await this.audit.record({ action: 'content.reorder', targetType: type, targetId: null, meta: { count: items.length } }, tx);
        });
        return { success: true };
    }

    /** Convenience for create/update: takes the "after" snapshot itself. */
    async recordSaved(type: ContentTargetType, id: string, before: ContentSnapshot) {
        const after = await this.snapshot(type, id).catch(() => null);
        await this.record(type, id, before, after);
    }

    private eventsFor(type: ContentTargetType, before: ContentSnapshot, after: ContentSnapshot) {
        const deleted = (snap: ContentSnapshot) => !snap || snap.isDeleted === true;
        if (deleted(before) && !deleted(after)) {
            return [{ action: 'content.create' as const, changes: diffAllowed(type, null, after) }];
        }
        if (!deleted(before) && deleted(after)) {
            return [{ action: 'content.delete' as const, changes: null }];
        }
        const changes = diffAllowed(type, before, after);
        if (!changes) return [];
        // publishedAt follows isPublished; it is not a separate edit.
        const { isPublished, ...rest } = changes;
        delete rest.publishedAt;
        const events: Array<{ action: 'content.publish' | 'content.unpublish' | 'content.update'; changes: typeof changes | null }> = [];
        if (isPublished) {
            events.push({ action: isPublished.to ? 'content.publish' : 'content.unpublish', changes: { isPublished } });
        }
        if (Object.keys(rest).length > 0 || !isPublished) events.push({ action: 'content.update', changes: isPublished ? rest : changes });
        return events;
    }
}
