import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import request from 'supertest';
import { PermissionEnum, PREVIEWABLE_SECTIONS, PreviewableSectionType } from '@repo/shared';
import { PreviewDraftsService } from '@/preview/preview-drafts.service';
import { PreviewService } from '@/preview/preview.service';
import { PrismaService } from '@/prisma/prisma.service';
import { seedPages } from '../prisma/seed-content/pages';
import { bootAuditApp, makeUser } from './audit-e2e-helpers';

/**
 * Feature 005 T055 (Story 3): unsaved section content is shown on its own public page, to whoever holds the preview
 * link, for 30 minutes, and to nobody else. Real test database; the content is the seeded page content with a marker.
 */
const TYPES = Object.keys(PREVIEWABLE_SECTIONS) as PreviewableSectionType[];

const seeded = (type: string): Record<string, any> => structuredClone((seedPages as Array<{ type: string; data: any }>).find((p) => p.type === type)!.data);

/** Puts `marker` into a field of this section that its public page shows. */
function withMarker(type: PreviewableSectionType, marker: string) {
    const data = seeded(type);
    const text = { ar: marker, en: marker };
    if (type === 'site-chrome') data.headerCta.label = text;
    else if (type === 'service-shared') data.notSureTitle = text;
    else data.hero.title = text;
    return data;
}

/** The public read that shows this section. */
function publicRoute(type: PreviewableSectionType) {
    if (type === 'site-chrome') return '/api/site/chrome';
    if (type.startsWith('legal-')) return `/api/pages/legal/${PREVIEWABLE_SECTIONS[type].key}`;
    return `/api/pages/${PREVIEWABLE_SECTIONS[type].key}`;
}

describe('Preview unsaved page content (E2E, real database)', () => {
    let app: INestApplication;
    let prisma: PrismaService;
    let jwt: JwtService;
    let editor: Awaited<ReturnType<typeof makeUser>>;

    beforeAll(async () => {
        ({ app, prisma, jwt } = await bootAuditApp());
        editor = await makeUser(prisma, jwt, [PermissionEnum.AdminPortalSiteContentUpdate], 'Preview Editor');
    });
    afterAll(async () => {
        if (app) await app.close();
    });

    const post = (body: unknown, token = editor.token) =>
        request(app.getHttpServer()).post('/api/admin/preview-drafts').set('Authorization', token).send(body);
    const read = (route: string, previewToken?: string) => {
        const req = request(app.getHttpServer()).get(`${route}?lang=en`);
        return previewToken ? req.set('X-Preview-Token', previewToken) : req;
    };
    const tokenOf = (url: string) => new URL(url).searchParams.get('token')!;

    it.each(TYPES)('%s: the draft is shown on its page with the link, and never without it', async (type) => {
        const marker = `Draft ${type} ${Date.now()}`;
        const res = await post({ sectionType: type, data: withMarker(type, marker), lang: 'en' });
        expect(res.status).toBe(201);
        const url = new URL(res.body.url);
        expect(url.pathname).toBe('/api/preview');
        expect(url.searchParams.get('path')!.startsWith(`/en${PREVIEWABLE_SECTIONS[type].path}`)).toBe(true);
        const minutes = (new Date(res.body.expiresAt).getTime() - Date.now()) / 60_000;
        expect(minutes).toBeGreaterThan(28);
        expect(minutes).toBeLessThanOrEqual(30);

        const previewed = await read(publicRoute(type), tokenOf(res.body.url));
        expect(previewed.status).toBe(200);
        expect(JSON.stringify(previewed.body)).toContain(marker);
        expect(previewed.headers['cache-control']).toBe('no-store');

        const visitor = await read(publicRoute(type));
        expect(JSON.stringify(visitor.body)).not.toContain(marker);
    });

    it('a draft appears only on the page it belongs to', async () => {
        const marker = `Only about ${Date.now()}`;
        const res = await post({ sectionType: 'page-about', data: withMarker('page-about', marker) });
        const other = await read('/api/pages/contact', tokenOf(res.body.url));
        expect(JSON.stringify(other.body)).not.toContain(marker);
    });

    it('an expired link, or an expired draft, shows the saved page', async () => {
        const marker = `Expired ${Date.now()}`;
        const res = await post({ sectionType: 'page-home', data: withMarker('page-home', marker) });
        const { draftId } = app.get(PreviewService).verifyToken(tokenOf(res.body.url))!;

        const oldLink = app.get(PreviewService).issueToken({ kind: 'page', key: 'home', draftId }, -10).token;
        expect(JSON.stringify((await read('/api/pages/home', oldLink)).body)).not.toContain(marker);

        await prisma.previewDraft.update({ where: { id: draftId }, data: { expiresAt: new Date(Date.now() - 1000) } });
        expect(JSON.stringify((await read('/api/pages/home', tokenOf(res.body.url))).body)).not.toContain(marker);

        await app.get(PreviewDraftsService).deleteExpired();
        expect(await prisma.previewDraft.findUnique({ where: { id: draftId } })).toBeNull();
    });

    it('invalid content answers 422 with the same errors as saving, and stores nothing', async () => {
        const drafts = await prisma.previewDraft.count({ where: { createdById: editor.id } });
        const preview = await post({ sectionType: 'page-home', data: {} });
        // The section routes ask for every section permission at once, so saving is compared as a user holding them all.
        const admin = await makeUser(prisma, jwt, Object.values(PermissionEnum), 'Preview Admin');
        const save = await request(app.getHttpServer()).put('/api/admin/sections/page-home').set('Authorization', admin.token).send({});
        expect(preview.status).toBe(422);
        expect(save.status).toBe(400);
        expect(preview.body.errors).toEqual(save.body.errors);
        expect(await prisma.previewDraft.count({ where: { createdById: editor.id } })).toBe(drafts);
    });

    it('refuses sections without a page, and users who may not edit site content', async () => {
        expect((await post({ sectionType: 'estimator-config', data: {} })).status).toBe(400);
        const viewer = await makeUser(prisma, jwt, [PermissionEnum.AdminPortalSiteContentView], 'Preview Viewer');
        expect((await post({ sectionType: 'page-home', data: seeded('page-home') }, viewer.token)).status).toBe(403);
    });

    it('is not a change: no audit event is written for a preview', async () => {
        await post({ sectionType: 'legal-terms', data: seeded('legal-terms') });
        expect(await prisma.auditEvent.count({ where: { actorId: editor.id, action: 'admin.write' } })).toBe(0);
    });
});
