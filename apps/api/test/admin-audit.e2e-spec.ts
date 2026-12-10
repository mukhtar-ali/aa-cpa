import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import request from 'supertest';
import { PermissionEnum } from '@repo/shared';
import { PrismaService } from '@/prisma/prisma.service';
import { bootAuditApp, makeUser } from './audit-e2e-helpers';

/** Feature 005 T018: the Audit Log endpoints (contracts/api-additions.md), on the real test database. */
describe('Audit Log API (E2E, real database)', () => {
    let app: INestApplication;
    let prisma: PrismaService;
    let jwt: JwtService;
    let viewer: Awaited<ReturnType<typeof makeUser>>;
    let exporter: Awaited<ReturnType<typeof makeUser>>;
    let outsider: Awaited<ReturnType<typeof makeUser>>;
    const sameInstant = new Date('2026-12-01T10:00:00.000Z');

    beforeAll(async () => {
        ({ app, prisma, jwt } = await bootAuditApp());
        viewer = await makeUser(prisma, jwt, [PermissionEnum.AdminPortalAuditView], 'Viewer V');
        exporter = await makeUser(prisma, jwt, [PermissionEnum.AdminPortalAuditView, PermissionEnum.AdminPortalAuditExport], 'Exporter E');
        outsider = await makeUser(prisma, jwt, [PermissionEnum.AdminPortalLeadsView]);
        // Seven events at the same instant (cursor ties), plus older ones and two sign-in attempts.
        await prisma.auditEvent.createMany({
            data: [
                ...Array.from({ length: 7 }, (_, i) => ({
                    at: sameInstant,
                    actorId: viewer.id,
                    actorName: 'Viewer V',
                    actorKind: 'user' as const,
                    action: 'content.update',
                    targetType: 'service',
                    targetId: `svc-${i}`,
                    targetLabel: `خدمة ${i}`,
                    changes: { order: { from: i, to: i + 1 } },
                })),
                { at: new Date('2026-11-01T00:00:00Z'), actorId: exporter.id, actorName: 'Exporter E', actorKind: 'user' as const, action: 'privacy.erase', targetType: 'privacy', targetId: 'h'.repeat(64), targetLabel: 'Data subject hhhhhhhh' },
                { at: new Date('2026-10-01T00:00:00Z'), actorName: 'System', actorKind: 'system' as const, action: 'audit.prune', targetType: 'audit' },
            ],
        });
        await prisma.loginAttempt.createMany({
            data: [
                { email: 'nobody@test.local', success: false, ipAddress: '10.0.0.9', failureReason: 'unknown_email', createdAt: sameInstant },
                { email: viewer.email, userId: viewer.id, success: true, ipAddress: '10.0.0.8', createdAt: new Date('2026-11-15T00:00:00Z') },
            ],
        });
    });

    afterAll(async () => {
        if (app) await app.close();
    });

    const get = (path: string, token: string) => request(app.getHttpServer()).get(path).set('Authorization', token);

    it('refuses the log without audit.view', async () => {
        await get('/api/admin/audit', outsider.token).expect(403);
        await request(app.getHttpServer()).get('/api/admin/audit').expect(401);
    });

    // Other specs write events to the same database at the same time, so every check filters on this spec's own actors.
    it('lists events and sign-in attempts newest first', async () => {
        const res = await get(`/api/admin/audit?limit=100&actorId=${viewer.id}`, viewer.token).expect(200);
        const failed = (await get('/api/admin/audit?q=nobody@test.local', viewer.token).expect(200)).body.items;
        expect(failed.map((e: { action: string }) => e.action)).toEqual(['auth.sign_in.failure']);
        const actions = res.body.items.map((e: { action: string }) => e.action);
        expect(actions).toContain('auth.sign_in.success');
        const times = res.body.items.map((e: { at: string }) => Date.parse(e.at));
        expect([...times].sort((a, b) => b - a)).toEqual(times);
    });

    it('pages with a stable cursor: no duplicates or gaps across equal timestamps', async () => {
        const all = (await get(`/api/admin/audit?limit=100&actorId=${viewer.id}`, viewer.token).expect(200)).body.items.map((e: { id: string }) => e.id);
        const seen: string[] = [];
        let cursor: string | null = null;
        do {
            const res: { body: any } = await get(`/api/admin/audit?limit=3&actorId=${viewer.id}${cursor ? `&cursor=${cursor}` : ''}`, viewer.token).expect(200);
            seen.push(...res.body.items.map((e: { id: string }) => e.id));
            cursor = res.body.nextCursor;
        } while (cursor);
        expect(seen).toEqual(all);
        expect(seen).toHaveLength(8);
        expect(new Set(seen).size).toBe(seen.length);
    });

    it('filters by actor, action, item type and date range, and finds sign-ins by the attempted email', async () => {
        const byActor = (await get(`/api/admin/audit?actorId=${exporter.id}`, viewer.token).expect(200)).body.items;
        expect(byActor.map((e: { action: string }) => e.action)).toEqual(['privacy.erase']);
        const byAction = (await get(`/api/admin/audit?action=content.update&limit=100&actorId=${viewer.id}`, viewer.token).expect(200)).body.items;
        expect(byAction).toHaveLength(7);
        const byType = (await get('/api/admin/audit?targetType=audit&to=2026-10-02T00:00:00Z', viewer.token).expect(200)).body.items;
        expect(byType.map((e: { action: string }) => e.action)).toEqual(['audit.prune']);
        const inRange = (await get('/api/admin/audit?from=2026-10-15T00:00:00Z&to=2026-11-20T00:00:00Z', viewer.token).expect(200)).body.items;
        expect(inRange.map((e: { action: string }) => e.action).sort()).toEqual(['auth.sign_in.success', 'privacy.erase']);
        const byEmail = (await get('/api/admin/audit?q=nobody@test.local', viewer.token).expect(200)).body.items;
        expect(byEmail).toHaveLength(1);
        expect(byEmail[0]).toMatchObject({ action: 'auth.sign_in.failure', actorKind: 'anonymous', meta: { failureReason: 'unknown_email' } });
        await get('/api/admin/audit?action=not.real', viewer.token).expect(400);
    });

    it('returns one event with its changes', async () => {
        const [first] = (await get(`/api/admin/audit?action=content.update&limit=1&actorId=${viewer.id}`, viewer.token).expect(200)).body.items;
        const detail = (await get(`/api/admin/audit/${first.id}`, viewer.token).expect(200)).body;
        expect(detail).toMatchObject({ id: first.id, changes: { order: expect.any(Object) } });
        const [signIn] = (await get(`/api/admin/audit?action=auth.sign_in.success&actorId=${viewer.id}`, viewer.token).expect(200)).body.items;
        await get(`/api/admin/audit/${signIn.id}`, viewer.token).expect(200);
        await get('/api/admin/audit/00000000-0000-0000-0000-000000000000', viewer.token).expect(404);
    });

    it('has no route that changes or deletes an event', async () => {
        const [first] = (await get(`/api/admin/audit?limit=1&actorId=${viewer.id}`, viewer.token).expect(200)).body.items;
        for (const method of ['put', 'patch', 'delete'] as const) {
            const res = await request(app.getHttpServer())[method](`/api/admin/audit/${first.id}`).set('Authorization', exporter.token).send({});
            expect([404, 405]).toContain(res.status);
        }
        await request(app.getHttpServer()).post('/api/admin/audit').set('Authorization', exporter.token).send({}).expect(404);
    });

    it('exports CSV only with audit.export, and records the export', async () => {
        await get('/api/admin/audit/export.csv', viewer.token).expect(403);
        const res = await get(`/api/admin/audit/export.csv?action=content.update&actorId=${viewer.id}`, exporter.token).expect(200);
        expect(res.headers['content-type']).toContain('text/csv');
        const lines = res.text.replace(/^﻿/, '').trim().split('\n');
        expect(lines[0]).toBe('at,actorName,actorKind,action,targetType,targetId,targetLabel,ipAddress,changes,meta');
        expect(lines).toHaveLength(8);
        const exports = await prisma.auditEvent.findMany({ where: { action: 'audit.export', actorId: exporter.id } });
        expect(exports).toHaveLength(1);
        expect(exports[0]).toMatchObject({ actorId: exporter.id, actorName: 'Exporter E', meta: { filters: { action: 'content.update', actorId: viewer.id } } });
    });
});
