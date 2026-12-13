/**
 * Feature 005, Story 4 (T060): maintenance mode and "Refresh public site" against the real database: who may use them,
 * one audit event per change, what the website is told, and whether a refresh is reported truthfully.
 */
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { PermissionEnum as P } from '@repo/shared';
import request from 'supertest';
import { customEnv } from '@/config/custom-env';
import { PrismaService } from '@/prisma/prisma.service';
import { bootAuditApp, makeUser } from './audit-e2e-helpers';

describe('System controls (E2E, real database)', () => {
    let app: INestApplication;
    let prisma: PrismaService;
    let jwt: JwtService;
    let admin: Awaited<ReturnType<typeof makeUser>>;
    let web: Server;
    let webUrl: string;
    const received: string[][] = [];
    const originalUrl = customEnv.WEB_REVALIDATE_URL;
    const env = customEnv as unknown as Record<string, string>;
    const originalEnvUrl = process.env.WEB_REVALIDATE_URL;

    beforeAll(async () => {
        ({ app, prisma, jwt } = await bootAuditApp());
        admin = await makeUser(prisma, jwt, [P.AdminPortalSystemControl], 'System Admin');
        web = createServer((req, res) => {
            let body = '';
            req.on('data', (chunk) => (body += chunk));
            req.on('end', () => {
                received.push((JSON.parse(body) as { tags: string[] }).tags);
                res.end('{}');
            });
        });
        await new Promise<void>((resolve) => web.listen(0, '127.0.0.1', resolve));
        webUrl = `http://127.0.0.1:${(web.address() as AddressInfo).port}/api/revalidate`;
    });

    afterAll(async () => {
        env.WEB_REVALIDATE_URL = originalUrl;
        process.env.WEB_REVALIDATE_URL = originalEnvUrl ?? '';
        await prisma.section.deleteMany({ where: { type: 'system-settings' } });
        await new Promise((resolve) => web.close(resolve));
        await app.close();
    });

    const http = () => request(app.getHttpServer());
    const put = (body: object, token = admin.token) => http().put('/api/admin/system/maintenance').set('Authorization', token).send(body);
    const events = async (action: string) => prisma.auditEvent.count({ where: { action, actorId: admin.id } });
    const publicState = (lang: string) => http().get(`/api/site/maintenance?lang=${lang}`);
    const inAnHour = () => new Date(Date.now() + 3_600_000).toISOString();

    it('is closed to a content editor, who also cannot reach it as a section', async () => {
        const editor = await makeUser(prisma, jwt, [P.AdminPortalPagesUpdate, P.AdminPortalPagesPublish, P.AdminPortalSystemSettingsUpdate], 'Editor');
        await put({ enabled: true }, editor.token).expect(403);
        await http().get('/api/admin/system/settings').set('Authorization', editor.token).expect(403);
        await http().post('/api/admin/system/refresh').set('Authorization', editor.token).expect(403);
        await http().get('/api/admin/sections/system-settings').set('Authorization', editor.token).expect(403);
        await http().put('/api/admin/sections/system-settings').set('Authorization', editor.token).send({ maintenance: { enabled: true } }).expect(403);
    });

    it('switches on and off with one audit event each, and tells the website', async () => {
        const [on, off] = [await events('system.maintenance_on'), await events('system.maintenance_off')];
        await put({ enabled: true, messageAr: 'نعود قريباً', messageEn: 'Back soon', endsAt: inAnHour() }).expect(200);
        expect(await events('system.maintenance_on')).toBe(on + 1);

        const english = await publicState('en').expect(200);
        expect(english.headers['cache-control']).toBe('no-store');
        expect(english.body).toMatchObject({ enabled: true, message: 'Back soon' });
        expect((await publicState('ar')).body.message).toBe('نعود قريباً');

        await put({ enabled: false, endsAt: inAnHour() }).expect(200);
        expect(await events('system.maintenance_off')).toBe(off + 1);
        expect((await publicState('en')).body).toEqual({ enabled: false, message: '', endsAt: null });
    });

    it('refuses an end time in the past and a message that is too long', async () => {
        await put({ enabled: true, endsAt: '2020-01-01T00:00:00Z' }).expect(400);
        await put({ enabled: true, messageEn: 'x'.repeat(501) }).expect(400);
        await put({ enabled: 'yes' }).expect(400);
    });

    it('opens the website again once the end time has passed', async () => {
        const endsAt = '2020-01-01T00:00:00.000Z';
        const data = { maintenance: { enabled: true, messageEn: 'Back soon', endsAt } };
        await prisma.section.upsert({ where: { type: 'system-settings' }, update: { data }, create: { type: 'system-settings', data } });

        expect((await publicState('en')).body).toEqual({ enabled: false, message: '', endsAt: null });
        const settings = await http().get('/api/admin/system/settings').set('Authorization', admin.token).expect(200);
        expect(settings.body.maintenance).toMatchObject({ enabled: false, ended: true, endsAt });
    });

    it('reports a refresh the website took, and records it', async () => {
        env.WEB_REVALIDATE_URL = process.env.WEB_REVALIDATE_URL = webUrl;
        const before = await events('system.refresh');
        const res = await http().post('/api/admin/system/refresh').set('Authorization', admin.token).expect(200);
        expect(res.body).toMatchObject({ ok: true });
        expect(received.flat()).toContain('site');
        expect(await events('system.refresh')).toBe(before + 1);
    });

    it('says why when the website cannot be reached', async () => {
        env.WEB_REVALIDATE_URL = process.env.WEB_REVALIDATE_URL = 'http://127.0.0.1:1/api/revalidate';
        const res = await http().post('/api/admin/system/refresh').set('Authorization', admin.token).expect(200);
        expect(res.body.ok).toBe(false);
        expect(res.body.error).toBeTruthy();
    }, 20_000);
});
