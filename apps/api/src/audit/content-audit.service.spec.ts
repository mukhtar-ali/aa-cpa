import { ContentAuditService } from './content-audit.service';

describe('ContentAuditService', () => {
    const setup = (rows: Array<Record<string, unknown> | null>) => {
        const findUnique = jest.fn();
        rows.forEach((row) => findUnique.mockResolvedValueOnce(row));
        const tx: any = { office: { findUnique, update: jest.fn().mockResolvedValue({ id: 'o1' }) }, service: { findUnique } };
        const prisma: any = { $transaction: jest.fn((fn: (t: unknown) => unknown) => fn(tx)) };
        const audit: any = { record: jest.fn().mockResolvedValue(undefined) };
        return { tx, audit, service: new ContentAuditService(prisma, audit) };
    };
    const office = (over: Record<string, unknown> = {}) => ({ id: 'o1', city: { ar: 'الرياض', en: 'Riyadh' }, order: 1, isPublished: true, isDeleted: false, updatedAt: new Date(), ...over });

    it('records content.update with the changed fields and an Arabic label, in the write transaction', async () => {
        const { tx, audit, service } = setup([office(), office({ order: 3 })]);
        await service.change('office', 'o1', (t: any) => t.office.update({}));
        expect(audit.record).toHaveBeenCalledTimes(1);
        expect(audit.record.mock.calls[0]).toEqual([
            expect.objectContaining({ action: 'content.update', targetType: 'office', targetId: 'o1', targetLabel: 'الرياض', changes: { order: { from: 1, to: 3 } } }),
            tx,
        ]);
    });

    it('records hiding an item as content.unpublish, and a second event only when other fields changed too', async () => {
        const hidden = setup([office(), office({ isPublished: false })]);
        await hidden.service.change('office', 'o1', async () => null);
        expect(hidden.audit.record.mock.calls.map((c: any[]) => c[0].action)).toEqual(['content.unpublish']);
        const both = setup([office(), office({ isPublished: false, order: 2 })]);
        await both.service.change('office', 'o1', async () => null);
        expect(both.audit.record.mock.calls.map((c: any[]) => c[0].action)).toEqual(['content.unpublish', 'content.update']);
    });

    it('records create and soft delete', async () => {
        const created = setup([office()]);
        await created.service.create('office', async () => ({ id: 'o1' }));
        expect(created.audit.record.mock.calls[0][0].action).toBe('content.create');
        const deleted = setup([office(), office({ isDeleted: true })]);
        await deleted.service.change('office', 'o1', async () => null);
        expect(deleted.audit.record.mock.calls[0][0]).toMatchObject({ action: 'content.delete', changes: null });
    });

    it('fails the write when the event cannot be recorded (fail-closed)', async () => {
        const { audit, service } = setup([office(), office({ isDeleted: true })]);
        audit.record.mockRejectedValue(new Error('audit down'));
        await expect(service.change('office', 'o1', async () => null)).rejects.toThrow('audit down');
    });

    it('flattens translations so the diff names title.ar / title.en', async () => {
        const row = { id: 's1', slug: 'audit', isDeleted: false, translations: [{ id: 't', serviceId: 's1', language: 'ar', title: 'تدقيق' }, { id: 't2', serviceId: 's1', language: 'en', title: 'Audit' }] };
        const { service } = setup([row]);
        const snap = await service.snapshot('service', 's1', setup([row]).tx);
        expect(snap).toMatchObject({ 'title.ar': 'تدقيق', 'title.en': 'Audit', slug: 'audit' });
        expect(snap).not.toHaveProperty('serviceId.ar');
        expect(ContentAuditService.label(snap, 's1')).toBe('تدقيق');
    });

    describe('reorder', () => {
        const reorderSetup = (rows: Array<{ id: string; order: number }>) => {
            const tx: any = { office: { findMany: jest.fn().mockResolvedValue(rows), update: jest.fn() } };
            const prisma: any = { $transaction: jest.fn((fn: (t: unknown) => unknown) => fn(tx)) };
            const audit: any = { record: jest.fn().mockResolvedValue(undefined) };
            return { tx, audit, service: new ContentAuditService(prisma, audit) };
        };
        const saved = [{ id: 'a', order: 0 }, { id: 'b', order: 1 }, { id: 'c', order: 2 }];

        it('writes only the moved items and one content.reorder event, in the same transaction', async () => {
            const { tx, audit, service } = reorderSetup(saved);
            await service.reorder('office', [{ id: 'b', order: 0 }, { id: 'a', order: 1 }, { id: 'c', order: 2 }], ['a', 'b', 'c']);
            expect(tx.office.update.mock.calls.map((c: any[]) => c[0])).toEqual([
                { where: { id: 'b' }, data: { order: 0 } },
                { where: { id: 'a' }, data: { order: 1 } },
            ]);
            expect(audit.record).toHaveBeenCalledWith(
                expect.objectContaining({ action: 'content.reorder', targetType: 'office', targetId: null, meta: { count: 3 } }),
                tx,
            );
        });

        it('refuses a stale order with 409 and the current ids', async () => {
            const { tx, audit, service } = reorderSetup(saved);
            const error = await service.reorder('office', [{ id: 'a', order: 0 }], ['b', 'a', 'c']).catch((e) => e);
            expect(error.getStatus()).toBe(409);
            expect(error.getResponse()).toMatchObject({ currentIds: ['a', 'b', 'c'] });
            expect(tx.office.update).not.toHaveBeenCalled();
            expect(audit.record).not.toHaveBeenCalled();
        });

        it('treats an added or removed item as a conflict, but not items with equal order', async () => {
            await expect(reorderSetup(saved).service.reorder('office', [{ id: 'a', order: 0 }], ['a', 'b'])).rejects.toThrow('The order changed');
            const tied = reorderSetup([{ id: 'a', order: 0 }, { id: 'b', order: 0 }]);
            await expect(tied.service.reorder('office', [{ id: 'b', order: 0 }, { id: 'a', order: 1 }], ['b', 'a'])).resolves.toEqual({ success: true });
        });

        it('refuses ids that are not in the collection', async () => {
            await expect(reorderSetup(saved).service.reorder('office', [{ id: 'x', order: 0 }])).rejects.toThrow('not found');
        });

        it('fails the reorder when the event cannot be recorded', async () => {
            const { audit, service } = reorderSetup(saved);
            audit.record.mockRejectedValue(new Error('audit down'));
            await expect(service.reorder('office', [{ id: 'a', order: 0 }])).rejects.toThrow('audit down');
        });
    });
});
