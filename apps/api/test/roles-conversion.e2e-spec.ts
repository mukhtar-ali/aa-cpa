import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import request from 'supertest';
import { AppThrottlerGuard } from '@/common/app-throttler.guard';
import { PrismaService } from '@/prisma/prisma.service';
import { RoleConversionService } from '@/roles/role-conversion.service';
import { bootAuditApp } from './audit-e2e-helpers';

/**
 * Feature 006, quickstart Q1 and SC-002: users as they are before the release (their own permission list, no role) can do
 * the same things after the conversion. Each entry in PROBES is one thing the old API let some of them do.
 */
const PROBES = {
    pages: ['get', '/api/admin/sections/site-chrome'],
    savePages: ['put', '/api/admin/sections/site-chrome'],
    offices: ['get', '/api/admin/offices'],
    addOffice: ['post', '/api/admin/offices'],
    pageSeo: ['get', '/api/seo'],
    redirects: ['get', '/api/admin/redirects'],
    addRedirect: ['post', '/api/admin/redirects'],
    emailSettings: ['get', '/api/common/email-settings'],
    notificationSettings: ['get', '/api/admin/sections/notification-settings'],
    outbox: ['get', '/api/admin/outbox'],
    services: ['get', '/api/admin/services'],
    publishService: ['put', '/api/admin/services/missing/publish'],
    upload: ['post', '/api/upload/image'],
    users: ['get', '/api/users/admin/list'],
} as const;
type Probe = keyof typeof PROBES;

const EVERYTHING_BEFORE = [
    'permissions.update', 'admin_portal.manage_content', 'admin_portal.settings.notifications', 'monitoring.view',
    'admin_portal.estimator.update', 'admin_portal.seo.view', 'admin_portal.seo.update',
    'admin_portal.site_content.view', 'admin_portal.site_content.update',
    ...['create', 'update', 'delete', 'view', 'activate'].map((a) => `admin_portal.users.${a}`),
    ...['services', 'sectors', 'news', 'careers'].flatMap((area) => ['create', 'update', 'delete', 'view'].map((a) => `admin_portal.${area}.${a}`)),
    ...['leads', 'applications'].flatMap((area) => ['view', 'update', 'export', 'erase'].map((a) => `admin_portal.${area}.${a}`)),
];

const SAMPLES: { name: string; held: string[]; allowed: Probe[] }[] = [
    { name: 'everything', held: EVERYTHING_BEFORE, allowed: Object.keys(PROBES) as Probe[] },
    {
        name: 'manage content',
        held: ['admin_portal.manage_content'],
        allowed: ['pages', 'savePages', 'pageSeo', 'emailSettings', 'notificationSettings', 'upload'],
    },
    {
        name: 'site content editor',
        held: ['admin_portal.site_content.view', 'admin_portal.site_content.update'],
        // Uploading is new to them on purpose (spec FR-008).
        allowed: ['pages', 'savePages', 'offices', 'addOffice', 'upload'],
    },
    { name: 'notification settings', held: ['admin_portal.settings.notifications'], allowed: ['notificationSettings', 'outbox'] },
    { name: 'redirects', held: ['admin_portal.seo.view', 'admin_portal.seo.update'], allowed: ['redirects', 'addRedirect'] },
    { name: 'service editor', held: ['admin_portal.services.view', 'admin_portal.services.update'], allowed: ['services', 'publishService', 'upload'] },
    { name: 'nothing', held: [], allowed: [] },
    { name: 'also nothing', held: ['admin_portal.users.update'], allowed: [] },
];

describe('Converting users to roles (E2E, real database)', () => {
    let app: INestApplication;
    let prisma: PrismaService;
    let jwt: JwtService;
    let conversion: RoleConversionService;
    const users = new Map<string, { id: string; token: string }>();

    const roleOf = async (name: string) =>
        (await prisma.user.findUniqueOrThrow({ where: { id: users.get(name)!.id }, include: { role: true } })).role!;

    beforeAll(async () => {
        jest.spyOn(AppThrottlerGuard.prototype, 'canActivate').mockResolvedValue(true);
        ({ app, prisma, jwt } = await bootAuditApp());
        conversion = app.get(RoleConversionService);
        for (const [index, sample] of SAMPLES.entries()) {
            const tag = `conv-${Date.now().toString(36)}-${index}`;
            const user = await prisma.user.create({
                data: { fullName: sample.name, email: `${tag}@test.local`, username: tag, password: 'x', permissions: sample.held },
            });
            users.set(sample.name, { id: user.id, token: `Bearer ${jwt.sign({ id: user.id })}` });
        }
        await conversion.convert();
    }, 60_000);

    afterAll(async () => {
        await app?.close();
        jest.restoreAllMocks();
    });

    it.each(SAMPLES)('"$name" can do what they could before', async ({ name, allowed }) => {
        const got: Probe[] = [];
        for (const [probe, [verb, path]] of Object.entries(PROBES) as [Probe, (typeof PROBES)[Probe]][]) {
            const sent = request(app.getHttpServer())[verb](path).set('Authorization', users.get(name)!.token);
            const status = (await (verb === 'get' ? sent : sent.send({}))).status;
            if (status !== 403) got.push(probe);
        }
        expect(got.sort()).toEqual([...allowed].sort());
    }, 30_000);

    it('gives whoever held everything Super Admin, shares a role between equal sets and records it', async () => {
        expect((await roleOf('everything')).isSuperAdmin).toBe(true);
        // Any empty role will do (other specs share the database); on a first start it is the one named "No access".
        expect((await roleOf('nothing')).permissions).toEqual([]);
        expect((await roleOf('also nothing')).id).toBe((await roleOf('nothing')).id);
        expect((await roleOf('redirects')).nameEn).toMatch(/^Converted role \d+$/);

        const event = await prisma.auditEvent.findFirstOrThrow({ where: { action: 'user.role', targetId: users.get('redirects')!.id } });
        expect(event).toMatchObject({ actorKind: 'system', targetType: 'user' });
    });

    it('changes nothing when run again', async () => {
        const roles = await prisma.role.count();
        expect(await conversion.convert()).toBe(0);
        expect(await prisma.role.count()).toBe(roles);
    });

    it('applies a change of role on the next request', async () => {
        const { id, token } = users.get('redirects')!;
        const list = () => request(app.getHttpServer()).get('/api/admin/redirects').set('Authorization', token);
        expect((await list()).status).toBe(200);
        await prisma.user.update({ where: { id }, data: { roleId: (await roleOf('nothing')).id } });
        expect((await list()).status).toBe(403);
    });
});
