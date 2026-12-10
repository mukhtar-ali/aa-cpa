import { migrateAuditHistory } from './migrate-audit-history';

/** In-memory double of the four tables the migration touches. */
function memoryDb(audit: Array<{ meta: unknown; action: string }> = []) {
    const events = [...audit];
    return {
        events,
        auditEvent: {
            findMany: jest.fn(async () => events.map((e) => ({ meta: e.meta }))),
            create: jest.fn(async ({ data }: any) => {
                events.push(data);
                return data;
            }),
        },
        monitoringEvent: {
            findMany: jest.fn(async () => [
                { id: 'm1', name: 'cv.download', timestamp: new Date('2026-11-01'), properties: JSON.stringify({ applicationId: 'app-12345678-x', adminId: 'u1' }) },
            ]),
        },
        erasureLog: {
            findMany: jest.fn(async () => [
                { id: 'e-live', emailHash: 'a'.repeat(64), requestedById: 'u1', itemsErased: {}, at: new Date('2026-12-11') },
                { id: 'e-old', emailHash: 'b'.repeat(64), requestedById: 'system-retention', itemsErased: { applicationsCount: 2 }, at: new Date('2026-10-01') },
            ]),
        },
        user: { findUnique: jest.fn(async () => ({ fullName: 'Partner' })) },
    };
}

describe('migrateAuditHistory', () => {
    it('copies CV downloads and erasures, skipping an erasure already recorded live', async () => {
        const db = memoryDb([{ action: 'privacy.erase', meta: { erasureLogId: 'e-live' } }]);
        const result = await migrateAuditHistory(db as never);
        expect(result).toEqual({ cvDownloads: 1, erasures: 1, skipped: 1 });
        const cv = db.events.find((e: any) => e.action === 'cv.download') as any;
        expect(cv).toMatchObject({ actorId: 'u1', actorName: 'Partner', targetId: 'app-12345678-x', targetLabel: 'app-1234', meta: { sourceId: 'm1' } });
        const erase = db.events.find((e: any) => e.meta?.erasureLogId === 'e-old') as any;
        expect(erase).toMatchObject({ actorKind: 'system', targetLabel: 'Application retention' });
    });

    it('copies nothing on a second run', async () => {
        const db = memoryDb();
        await migrateAuditHistory(db as never);
        const created = db.auditEvent.create.mock.calls.length;
        const again = await migrateAuditHistory(db as never);
        expect(again).toEqual({ cvDownloads: 0, erasures: 0, skipped: 3 });
        expect(db.auditEvent.create.mock.calls.length).toBe(created);
    });
});
