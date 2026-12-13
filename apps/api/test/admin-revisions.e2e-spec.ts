/**
 * Feature 005, Story 9 (T094): history and restore of the legal pages and the estimator pricing, on the real database.
 */
import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Prisma } from '@prisma/client';
import { DEFAULT_ESTIMATOR_CONFIG, PermissionEnum as P } from '@repo/shared';
import request from 'supertest';
import { AuditService } from '@/audit/audit.service';
import { PrismaService } from '@/prisma/prisma.service';
import { bootAuditApp, makeUser } from './audit-e2e-helpers';

const KEY = 'legal-terms';

const page = (title: string, extra: object = {}) => ({
    version: '1',
    hero: { title: { ar: title, en: title } },
    summary: [],
    sections: [{ id: 'scope', title: { ar: 'النطاق', en: 'Scope' }, body: { ar: 'نص', en: `<p>${title}</p>` } }],
    ...extra,
});

describe('Revision history (E2E, real database)', () => {
    let app: INestApplication;
    let prisma: PrismaService;
    let jwt: JwtService;
    let admin: Awaited<ReturnType<typeof makeUser>>;
    let writer: Awaited<ReturnType<typeof makeUser>>;
    let viewer: Awaited<ReturnType<typeof makeUser>>;
    let saved: { legal: unknown; estimator: unknown };

    const contentOf = async (type: string) => (await prisma.section.findUnique({ where: { type } }))?.data;

    beforeAll(async () => {
        ({ app, prisma, jwt } = await bootAuditApp());
        admin = await makeUser(
            prisma,
            jwt,
            [P.AdminPortalPagesUpdate, P.AdminPortalPagesPublish, P.AdminPortalEstimatorUpdate],
            'Partner',
        );
        writer = await makeUser(prisma, jwt, [P.AdminPortalPagesUpdate], 'Writer');
        viewer = await makeUser(prisma, jwt, [P.AdminPortalPagesView, P.AdminPortalEstimatorView], 'Viewer');
        saved = { legal: await contentOf(KEY), estimator: await contentOf('estimator-config') };
    });
    afterAll(async () => {
        // Put the shared database's content back.
        for (const [type, data] of [[KEY, saved.legal], ['estimator-config', saved.estimator]] as [string, Prisma.InputJsonValue | undefined][]) {
            if (data) await prisma.section.update({ where: { type }, data: { data } });
            else await prisma.section.deleteMany({ where: { type } });
        }
        await prisma.contentRevision.deleteMany({ where: { entityKey: { in: [KEY, 'estimator-config'] } } });
        await app?.close();
    });
    beforeEach(async () => {
        await prisma.contentRevision.deleteMany({ where: { entityKey: { in: [KEY, 'estimator-config'] } } });
        await prisma.section.deleteMany({ where: { type: KEY } });
    });
    afterEach(() => jest.restoreAllMocks());

    const http = () => request(app.getHttpServer());
    const save = (data: unknown, key = KEY) => http().put(`/api/admin/sections/${key}`).set('Authorization', admin.token).send(data as object);
    const history = async (key = KEY) => (await http().get(`/api/admin/revisions/${key}`).set('Authorization', admin.token).expect(200)).body.items;
    const restore = (id: string, token = admin.token, key = KEY) =>
        http().post(`/api/admin/revisions/${key}/${id}/restore`).set('Authorization', token);

    it('keeps one version per save with who and when, newest first', async () => {
        await save(page('One')).expect(200);
        await save(page('Two')).expect(200);
        const items = await history();
        expect(items).toHaveLength(2);
        expect(items[0]).toMatchObject({ actorName: 'Partner', restoredFromId: null });
        const newest = await http().get(`/api/admin/revisions/${KEY}/${items[0].id}`).set('Authorization', admin.token).expect(200);
        expect(newest.body.data.hero.title.en).toBe('Two');
    });

    it('keeps the content that was there before history started', async () => {
        await prisma.section.create({ data: { type: KEY, data: page('Original') } });
        await save(page('Edited')).expect(200);
        const items = await history();
        expect(items).toHaveLength(2);
        expect(items[1].actorName).toBeNull();
        await restore(items[1].id).expect(200);
        expect(await contentOf(KEY)).toMatchObject({ hero: { title: { en: 'Original' } } });
    });

    it('restores an earlier version as a new one, with one audit event', async () => {
        await save(page('One')).expect(200);
        await save(page('Two')).expect(200);
        const [, first] = await history();
        const before = await prisma.auditEvent.count({ where: { targetId: KEY } });

        const res = await restore(first.id).expect(200);
        expect(res.body.data.hero.title.en).toBe('One');
        expect(await contentOf(KEY)).toMatchObject({ hero: { title: { en: 'One' } } });
        const items = await history();
        expect(items).toHaveLength(3);
        expect(items[0].restoredFromId).toBe(first.id);
        expect(await prisma.auditEvent.count({ where: { targetId: KEY } })).toBe(before + 1);
        const event = await prisma.auditEvent.findFirstOrThrow({ where: { targetId: KEY, action: 'revision.restore' }, orderBy: { at: 'desc' } });
        expect(event.meta).toMatchObject({ restoredFromId: first.id });
    });

    it('covers the estimator pricing', async () => {
        const pricing = { ...DEFAULT_ESTIMATOR_CONFIG, spreadPercent: 10 };
        await save(pricing, 'estimator-config').expect(200);
        await save({ ...pricing, spreadPercent: 30 }, 'estimator-config').expect(200);
        const items = await history('estimator-config');
        await restore(items[1].id, admin.token, 'estimator-config').expect(200);
        expect(await contentOf('estimator-config')).toMatchObject({ spreadPercent: 10 });
    });

    it('keeps only the newest 50', async () => {
        const at = Date.parse('2025-01-01T00:00:00Z');
        await prisma.contentRevision.createMany({
            data: Array.from({ length: 50 }, (_, i) => ({ entityKey: KEY, data: page(`Old ${i}`), createdAt: new Date(at + i * 1000) })),
        });
        await save(page('New')).expect(200);
        expect(await prisma.contentRevision.count({ where: { entityKey: KEY } })).toBe(50);
        expect(await prisma.contentRevision.count({ where: { entityKey: KEY, createdAt: new Date(at) } })).toBe(0);
    });

    it('refuses a version that no longer passes the checks, or whose picture is gone', async () => {
        await save(page('One')).expect(200);
        const invalid = await prisma.contentRevision.create({ data: { entityKey: KEY, data: { version: '0' } } });
        const res = await restore(invalid.id).expect(422);
        expect(res.body.errors.length).toBeGreaterThan(0);

        const gone = 'http://localhost:3001/uploads/2020-01-01/gone.webp';
        const withPicture = page('Picture', {
            hero: { title: { ar: 'ص', en: 'Picture' }, image: { url: gone, width: 1, height: 1, alt: { ar: '', en: '' } } },
        });
        const lost = await prisma.contentRevision.create({ data: { entityKey: KEY, data: withPicture } });
        const refused = await restore(lost.id).expect(422);
        expect(refused.body.errors).toEqual([expect.objectContaining({ field: 'hero.image' })]);
        expect(await contentOf(KEY)).toMatchObject({ hero: { title: { en: 'One' } } });
    });

    it('saves neither the content nor a version when the event cannot be recorded', async () => {
        await save(page('One')).expect(200);
        jest.spyOn(app.get(AuditService), 'record').mockRejectedValue(new Error('audit storage down'));
        await save(page('Two')).expect(500);
        jest.restoreAllMocks();
        expect(await history()).toHaveLength(1);
        expect(await contentOf(KEY)).toMatchObject({ hero: { title: { en: 'One' } } });
    });

    it('needs edit permission to read and save permission to restore', async () => {
        await save(page('One')).expect(200);
        const [only] = await history();
        const read = (token: string, key = KEY) => http().get(`/api/admin/revisions/${key}`).set('Authorization', token);
        await read(viewer.token).expect(403);
        await read(writer.token).expect(200);
        await read(writer.token, 'estimator-config').expect(403);
        await restore(only.id, writer.token).expect(403);
        await read(admin.token, 'email-settings').expect(404);
        await restore('missing').expect(404);
    });
});
