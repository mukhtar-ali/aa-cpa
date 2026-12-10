import type { PrismaClient } from '@prisma/client';

type Db = Pick<PrismaClient, 'auditEvent' | 'monitoringEvent' | 'erasureLog' | 'user'>;

function metaId(meta: unknown, key: string): string | null {
    if (!meta || typeof meta !== 'object') return null;
    const value = (meta as Record<string, unknown>)[key];
    return typeof value === 'string' ? value : null;
}

function parseProperties(raw: unknown): Record<string, unknown> {
    if (raw && typeof raw === 'object') return raw as Record<string, unknown>;
    if (typeof raw !== 'string') return {};
    try {
        const parsed = JSON.parse(raw);
        return parsed && typeof parsed === 'object' ? parsed : {};
    } catch {
        return {};
    }
}

/**
 * Copies the audit history kept before feature 005 into the audit trail (task T033): CV downloads stored as monitoring
 * events (`type = 'audit'`) and every PDPL erasure log. Idempotent: rows already copied (`meta.sourceId`) and erasures
 * already recorded, live or by an earlier run (`meta.erasureLogId`), are skipped. Source rows are never changed.
 */
export async function migrateAuditHistory(db: Db): Promise<{ cvDownloads: number; erasures: number; skipped: number }> {
    const existing = await db.auditEvent.findMany({
        where: { action: { in: ['cv.download', 'privacy.erase'] } },
        select: { meta: true },
    });
    const copiedSources = new Set(existing.map((row) => metaId(row.meta, 'sourceId')).filter(Boolean));
    const recordedErasures = new Set(existing.map((row) => metaId(row.meta, 'erasureLogId')).filter(Boolean));

    const names = new Map<string, string>();
    const nameOf = async (id: string | null): Promise<string> => {
        if (!id) return 'System';
        if (!names.has(id)) {
            const user = await db.user.findUnique({ where: { id }, select: { fullName: true } }).catch(() => null);
            names.set(id, user?.fullName || 'Unknown user');
        }
        return names.get(id)!;
    };

    let cvDownloads = 0;
    let erasures = 0;
    let skipped = 0;

    const monitoring = await db.monitoringEvent.findMany({ where: { type: 'audit' }, orderBy: { timestamp: 'asc' } });
    for (const row of monitoring) {
        if (copiedSources.has(row.id)) {
            skipped++;
            continue;
        }
        const props = parseProperties(row.properties);
        const adminId = typeof props.adminId === 'string' && props.adminId ? props.adminId : null;
        const applicationId = typeof props.applicationId === 'string' ? props.applicationId : null;
        await db.auditEvent.create({
            data: {
                at: row.timestamp,
                actorId: adminId,
                actorName: await nameOf(adminId),
                actorKind: adminId ? 'user' : 'system',
                action: row.name === 'cv.download' ? 'cv.download' : 'admin.write',
                targetType: 'application',
                targetId: applicationId,
                targetLabel: applicationId ? applicationId.slice(0, 8) : null,
                meta: { sourceId: row.id, migrated: true },
            },
        });
        cvDownloads++;
    }

    const logs = await db.erasureLog.findMany({ orderBy: { at: 'asc' } });
    for (const log of logs) {
        if (recordedErasures.has(log.id)) {
            skipped++;
            continue;
        }
        const system = !log.requestedById || log.requestedById === 'system-retention';
        await db.auditEvent.create({
            data: {
                at: log.at,
                actorId: system ? null : log.requestedById,
                actorName: system ? 'System' : await nameOf(log.requestedById),
                actorKind: system ? 'system' : 'user',
                action: 'privacy.erase',
                targetType: 'privacy',
                targetId: log.emailHash,
                targetLabel: system ? 'Application retention' : `Data subject ${log.emailHash.slice(0, 8)}`,
                meta: { erasureLogId: log.id, emailHash: log.emailHash, itemsErased: log.itemsErased as never, migrated: true },
            },
        });
        erasures++;
    }

    return { cvDownloads, erasures, skipped };
}
