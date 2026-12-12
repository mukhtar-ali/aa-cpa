/**
 * Feature 005, Story 6 (T070): bulk changes, the lead history, follow-ups and the greeting templates against the real
 * database.
 */
import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { DEFAULT_FOLLOW_UP_TEMPLATES, PermissionEnum as P } from '@repo/shared';
import request from 'supertest';
import { PrismaService } from '@/prisma/prisma.service';
import { bootAuditApp, makeUser } from './audit-e2e-helpers';

describe('Lead workflow (E2E, real database)', () => {
    let app: INestApplication;
    let prisma: PrismaService;
    let jwt: JwtService;
    let admin: Awaited<ReturnType<typeof makeUser>>;
    let viewer: Awaited<ReturnType<typeof makeUser>>;
    let outsider: Awaited<ReturnType<typeof makeUser>>;
    let seq = 0;

    beforeAll(async () => {
        ({ app, prisma, jwt } = await bootAuditApp());
        admin = await makeUser(prisma, jwt, [P.AdminPortalLeadsView, P.AdminPortalLeadsUpdate, P.AdminPortalNotificationSettingsUpdate], 'Coordinator');
        viewer = await makeUser(prisma, jwt, [P.AdminPortalLeadsView], 'Viewer');
        outsider = await makeUser(prisma, jwt, [P.AdminPortalPagesView], 'Outsider');
    });
    afterAll(async () => {
        await prisma.section.deleteMany({ where: { type: 'system-settings' } });
        await app.close();
    });

    const http = () => request(app.getHttpServer());
    const seed = (extra: Record<string, unknown> = {}) =>
        prisma.contact.create({
            data: { fullName: 'Lead', email: `wf-${Date.now()}-${++seq}@test.local`, mobile: '+966501234567', ...extra },
        });
    const bulk = (body: object, token = admin.token) => http().post('/api/admin/leads/bulk').set('Authorization', token).send(body);
    const activity = (id: string, token = admin.token) => http().get(`/api/admin/leads/${id}/activity`).set('Authorization', token);
    const followUp = (id: string, body: object, token = admin.token) =>
        http().post(`/api/admin/leads/${id}/follow-up`).set('Authorization', token).send(body);
    const events = (action: string, targetId?: string) => prisma.auditEvent.count({ where: { action, actorId: admin.id, targetId } });

    it('changes several leads at once, and names the one that no longer exists', async () => {
        const [first, second, gone] = [await seed(), await seed(), await seed()];
        await prisma.contact.delete({ where: { id: gone.id } });
        const summaries = await events('lead.bulk_update');

        const res = await bulk({ ids: [first.id, second.id, gone.id], status: 'contacted', assignedToId: viewer.id }).expect(200);
        expect(res.body.results).toEqual([
            { id: first.id, ok: true },
            { id: second.id, ok: true },
            { id: gone.id, ok: false, error: 'It no longer exists' },
        ]);
        const saved = await prisma.contact.findUniqueOrThrow({ where: { id: second.id } });
        expect(saved).toMatchObject({ status: 'contacted', assignedToId: viewer.id });
        expect(await events('lead.update', first.id)).toBe(1);
        expect(await events('lead.update', second.id)).toBe(1);
        expect(await events('lead.bulk_update')).toBe(summaries + 1);
    });

    it('refuses view-only users, too many ids, no change and an unknown assignee', async () => {
        const lead = await seed();
        await bulk({ ids: [lead.id], status: 'closed' }, viewer.token).expect(403);
        await bulk({ ids: Array.from({ length: 201 }, (_, i) => `id-${i}`), status: 'closed' }).expect(400);
        await bulk({ ids: [], status: 'closed' }).expect(400);
        await bulk({ ids: [lead.id] }).expect(400);
        await bulk({ ids: [lead.id], assignedToId: outsider.id }).expect(400);
    });

    it('updates 200 leads in under 5 seconds', async () => {
        const email = `many-${Date.now()}@test.local`;
        await prisma.contact.createMany({
            data: Array.from({ length: 200 }, (_, i) => ({ fullName: `Lead ${i}`, email, mobile: '+966501234567' })),
        });
        const ids = (await prisma.contact.findMany({ where: { email }, select: { id: true } })).map((c) => c.id);
        const started = Date.now();
        const res = await bulk({ ids, status: 'contacted' }).expect(200);
        expect(Date.now() - started).toBeLessThan(5000);
        expect(res.body.results.filter((r: { ok: boolean }) => r.ok)).toHaveLength(200);
    }, 30_000);

    it('keeps a history, newest first, including notes written before there was one', async () => {
        const lead = await seed({ notes: [{ authorId: admin.id, body: 'An older note', at: '2026-01-01T10:00:00.000Z' }] });
        await http().patch(`/api/admin/leads/${lead.id}`).set('Authorization', admin.token).send({ status: 'contacted' }).expect(200);
        await http().patch(`/api/admin/leads/${lead.id}`).set('Authorization', admin.token).send({ assignedToId: viewer.id }).expect(200);
        await http().post(`/api/admin/leads/${lead.id}/notes`).set('Authorization', admin.token).send({ body: 'Called them' }).expect(201);
        await followUp(lead.id, { channel: 'whatsapp' }).expect(204);

        const res = await activity(lead.id, viewer.token).expect(200);
        expect(res.body.map((e: { type: string }) => e.type)).toEqual(['follow_up', 'note', 'assignment', 'status', 'note']);
        expect(res.body[0]).toMatchObject({ to: 'whatsapp', actorName: 'Coordinator' });
        expect(res.body[1]).toMatchObject({ body: 'Called them', actorName: 'Coordinator' });
        expect(res.body[2]).toMatchObject({ toName: 'Viewer' });
        expect(res.body[3]).toMatchObject({ from: 'new', to: 'contacted' });
        expect(res.body[4]).toMatchObject({ body: 'An older note' });
    });

    it('protects the history and the follow-up', async () => {
        const lead = await seed();
        await http().get(`/api/admin/leads/${lead.id}/activity`).expect(401);
        await activity(lead.id, outsider.token).expect(403);
        await activity('unknown-id').expect(404);
        await followUp(lead.id, { channel: 'sms' }).expect(400);
        await http().post(`/api/admin/leads/${lead.id}/follow-up`).send({ channel: 'email' }).expect(401);
        await followUp(lead.id, { channel: 'email' }, viewer.token).expect(403);
        await followUp('unknown-id', { channel: 'email' }).expect(404);
    });

    it('serves default greetings, saves new ones with one audit event and leaves maintenance alone', async () => {
        const url = '/api/admin/system/follow-up-templates';
        const maintenance = { enabled: false, messageEn: 'kept' };
        await prisma.section.upsert({
            where: { type: 'system-settings' },
            update: { data: { maintenance } },
            create: { type: 'system-settings', data: { maintenance } },
        });
        expect((await http().get(url).set('Authorization', viewer.token).expect(200)).body).toEqual(DEFAULT_FOLLOW_UP_TEMPLATES);
        await http().get(url).expect(401);
        await http().get(url).set('Authorization', outsider.token).expect(403);

        const next = { ...DEFAULT_FOLLOW_UP_TEMPLATES, whatsappEn: 'Hi {name}' };
        await http().put(url).send(next).expect(401);
        await http().put(url).set('Authorization', viewer.token).send(next).expect(403);
        await http().put(url).set('Authorization', admin.token).send({ whatsappEn: 'Hi' }).expect(400);
        const saves = await events('settings.update');
        await http().put(url).set('Authorization', admin.token).send(next).expect(200);
        expect(await events('settings.update')).toBe(saves + 1);
        expect((await http().get(url).set('Authorization', viewer.token)).body.whatsappEn).toBe('Hi {name}');
        const stored = await prisma.section.findUniqueOrThrow({ where: { type: 'system-settings' } });
        expect((stored.data as { maintenance: unknown }).maintenance).toEqual(maintenance);
    });
});
