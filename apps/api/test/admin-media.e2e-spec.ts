/**
 * Feature 005, Story 8 (T087): the media library against the real database and the local-disk file driver.
 */
import { promises as fs } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { PermissionEnum as P } from '@repo/shared';
import request from 'supertest';
import { AuditService } from '@/audit/audit.service';
import { customEnv } from '@/config/custom-env';
import { backfillMedia } from '@/media/media-library';
import { PrismaService } from '@/prisma/prisma.service';
import { ResourceService } from '@/resource/resource.service';
import { bootAuditApp, makeUser } from './audit-e2e-helpers';

/** A 1x1 PNG. */
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGP4z8DwHwAFAAH/iZk9HQAAAABJRU5ErkJggg==', 'base64');

describe('Media library (E2E, real database)', () => {
    const original = { ...customEnv };
    let app: INestApplication;
    let prisma: PrismaService;
    let jwt: JwtService;
    let admin: Awaited<ReturnType<typeof makeUser>>;
    let editor: Awaited<ReturnType<typeof makeUser>>;
    let outsider: Awaited<ReturnType<typeof makeUser>>;
    let dir: string;
    let seq = 0;
    const offices: string[] = [];

    beforeAll(async () => {
        dir = await fs.mkdtemp(join(tmpdir(), 'media-e2e-'));
        Object.assign(customEnv, { UPLOADS_DIR: dir, STORAGE_DRIVER: 'local', API_PUBLIC_URL: 'http://api.media.test' });
        ({ app, prisma, jwt } = await bootAuditApp());
        admin = await makeUser(prisma, jwt, [P.AdminPortalMediaView, P.AdminPortalMediaUpdate, P.AdminPortalMediaDelete, P.AdminPortalSiteContentUpdate], 'Librarian');
        editor = await makeUser(prisma, jwt, [P.AdminPortalNewsUpdate], 'Editor');
        outsider = await makeUser(prisma, jwt, [P.AdminPortalLeadsView], 'Outsider');
    });
    afterAll(async () => {
        // Other suites count offices and read the library of a shared database.
        await prisma.office.deleteMany({ where: { id: { in: offices } } });
        await prisma.mediaAsset.deleteMany({ where: { url: { startsWith: 'http://api.media.test/' } } });
        await app?.close();
        Object.assign(customEnv, original);
        await fs.rm(dir, { recursive: true, force: true });
    });
    afterEach(() => jest.restoreAllMocks());

    const http = () => request(app.getHttpServer());

    /** Uploads through the real route and returns the library's row for the file. */
    async function upload(name = `photo-${++seq}`, token = admin.token) {
        const res = await http()
            .post('/api/upload/image')
            .set('Authorization', token)
            .attach('image', PNG, { filename: `${name}.png`, contentType: 'image/png' })
            .expect(201);
        const asset = await prisma.mediaAsset.findUniqueOrThrow({ where: { url: res.body.url } });
        return { asset, url: res.body.url as string };
    }
    async function office(url: string, alt = { ar: '', en: '' }, label = `Branch ${++seq}`) {
        const row = await prisma.office.create({
            data: {
                city: { ar: label, en: label },
                address: { ar: 'ش', en: 'St' },
                image: { url, width: 1, height: 1, alt },
                isPublished: false,
            },
        });
        offices.push(row.id);
        return row;
    }
    const list = (query = '', token = admin.token) => http().get(`/api/admin/media${query}`).set('Authorization', token);
    const describeImage = (id: string, altAr: string, altEn: string, token = admin.token) =>
        http().patch(`/api/admin/media/${id}`).set('Authorization', token).send({ altAr, altEn });
    const remove = (id: string, token = admin.token) => http().delete(`/api/admin/media/${id}`).set('Authorization', token);
    const altOf = async (id: string) => ((await prisma.office.findUniqueOrThrow({ where: { id } })).image as { alt: unknown }).alt;

    it('adds an uploaded image with its size and uploader', async () => {
        const { asset, url } = await upload('office-front');
        expect(asset).toMatchObject({ mimeType: 'image/webp', width: 1, height: 1, uploadedById: admin.id, altAr: '', altEn: '' });
        expect(asset.fileName).toContain('office-front');
        expect(asset.sizeBytes).toBeGreaterThan(0);

        const res = await list('?q=office-front').expect(200);
        expect(res.body.items).toEqual([expect.objectContaining({ url, uploadedByName: 'Librarian', usages: [] })]);
    });

    it('never lists a private file', async () => {
        const url = await app.get(ResourceService).uploadFile(
            { buffer: Buffer.from('%PDF-1.4'), mimetype: 'application/pdf', originalname: 'cv.pdf', size: 8 } as never,
            { visibility: 'private' },
        );
        expect(await prisma.mediaAsset.count({ where: { url } })).toBe(0);
        // Not even when a piece of content mentions it.
        await office(url);
        await backfillMedia(prisma, app.get(ResourceService));
        expect(await prisma.mediaAsset.count({ where: { url } })).toBe(0);
    });

    it('lets an editor read the library but not change it, and refuses others', async () => {
        const { asset } = await upload();
        await list('', editor.token).expect(200);
        await http().get(`/api/admin/media/${asset.id}`).set('Authorization', editor.token).expect(200);
        await describeImage(asset.id, 'أ', 'A', editor.token).expect(403);
        await remove(asset.id, editor.token).expect(403);
        await list('', outsider.token).expect(403);
    });

    it('changes the description everywhere it is followed, and leaves a place with its own', async () => {
        const { asset, url } = await upload();
        const followsA = await office(url);
        const followsB = await office(url);
        const own = await office(url, { ar: 'خاص', en: 'Our own' });
        await prisma.mediaAsset.update({ where: { id: asset.id }, data: { altAr: 'قديم', altEn: 'Old' } });
        await prisma.office.update({ where: { id: followsB.id }, data: { image: { url, width: 1, height: 1, alt: { ar: 'قديم', en: 'Old' } } } });

        const res = await describeImage(asset.id, 'جديد', 'New').expect(200);
        expect(res.body).toEqual({ updated: 2, keptOverride: 1 });
        expect(await altOf(followsA.id)).toEqual({ ar: 'جديد', en: 'New' });
        expect(await altOf(followsB.id)).toEqual({ ar: 'جديد', en: 'New' });
        expect(await altOf(own.id)).toEqual({ ar: 'خاص', en: 'Our own' });

        const detail = await http().get(`/api/admin/media/${asset.id}`).set('Authorization', admin.token).expect(200);
        expect(detail.body.usages).toHaveLength(3);
        expect(detail.body.usages.filter((u: { altOverridden: boolean }) => u.altOverridden)).toEqual([
            expect.objectContaining({ entityId: own.id, entityType: 'office', fieldPath: 'image' }),
        ]);
        expect(await prisma.auditEvent.count({ where: { action: 'media.alt_update', targetId: asset.id } })).toBe(1);
    });

    it('takes the first description an editor writes for an image that had none', async () => {
        const { asset, url } = await upload();
        await office(url, { ar: 'واجهة', en: 'Front' });
        await list().expect(200);
        expect(await prisma.mediaAsset.findUniqueOrThrow({ where: { id: asset.id } })).toMatchObject({ altAr: 'واجهة', altEn: 'Front' });
    });

    it('refuses to delete an image in use, then deletes it and its file once it is free', async () => {
        const { asset, url } = await upload();
        const used = await office(url, undefined, 'Riyadh office');
        const unused = async () => (await list('?unused=true').expect(200)).body.items.map((i: { id: string }) => i.id);
        expect(await unused()).not.toContain(asset.id);

        const refused = await remove(asset.id).expect(409);
        expect(refused.body.usages).toEqual([expect.objectContaining({ entityId: used.id, label: 'Riyadh office' })]);

        // Deleting the content that used it frees it at once.
        await prisma.office.update({ where: { id: used.id }, data: { isDeleted: true } });
        expect(await unused()).toContain(asset.id);
        await remove(asset.id).expect(204);
        expect(await prisma.mediaAsset.count({ where: { id: asset.id } })).toBe(0);
        await expect(fs.access(join(dir, ...asset.storageKey.split('/')))).rejects.toThrow();
        expect(await prisma.auditEvent.count({ where: { action: 'media.delete', targetId: asset.id } })).toBe(1);
    });

    it('keeps an image used only inside rich text', async () => {
        const { asset, url } = await upload();
        const section = await prisma.section.upsert({
            where: { type: 'media-e2e' },
            update: { data: { body: { en: `<p><img src="${url}"></p>` } }, isDeleted: false },
            create: { type: 'media-e2e', data: { body: { en: `<p><img src="${url}"></p>` } } },
        });
        await remove(asset.id).expect(409);
        await prisma.section.delete({ where: { id: section.id } });
        await remove(asset.id).expect(204);
    });

    it('keeps the file when the deletion cannot be recorded', async () => {
        const { asset } = await upload();
        jest.spyOn(app.get(AuditService), 'record').mockRejectedValue(new Error('audit storage down'));
        await remove(asset.id).expect(500);
        expect(await prisma.mediaAsset.count({ where: { id: asset.id } })).toBe(1);
        await fs.access(join(dir, ...asset.storageKey.split('/')));
    });

    it('backfills images the content already uses, once, and reports a missing file', async () => {
        const { asset, url } = await upload();
        await prisma.mediaAsset.delete({ where: { id: asset.id } });
        await office(url, { ar: 'قديمة', en: 'Before the library' });
        const gone = 'http://api.media.test/uploads/2020-01-01/gone.webp';
        await office(gone);

        const first = await backfillMedia(prisma, app.get(ResourceService));
        expect(first.missing.filter((m) => m.startsWith(gone))).toHaveLength(1);
        expect(await prisma.mediaAsset.findUniqueOrThrow({ where: { url } })).toMatchObject({ altEn: 'Before the library', width: 1 });

        const again = await backfillMedia(prisma, app.get(ResourceService));
        expect(again.added).toBe(0);
    });

    it('validates the description', async () => {
        const { asset } = await upload();
        await describeImage(asset.id, 'x'.repeat(256), '').expect(400);
        await describeImage('missing', 'أ', 'A').expect(404);
    });
});
