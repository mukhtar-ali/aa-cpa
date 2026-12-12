/**
 * Feature 005, Story 7 (T078): the inline CV viewer and bulk status for applications, against the real database and
 * the local-disk file driver.
 */
import { promises as fs } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { PermissionEnum as P } from '@repo/shared';
import request from 'supertest';
import { AuditService } from '@/audit/audit.service';
import { securityHeaders } from '@/common/security-headers.middleware';
import { customEnv } from '@/config/custom-env';
import { PrismaService } from '@/prisma/prisma.service';
import { LocalStorage } from '@/resource/storage/local.storage';
import { PRIVATE_KEY_PREFIX } from '@/resource/storage/storage-keys';
import { bootAuditApp, makeUser } from './audit-e2e-helpers';

describe('Application review (E2E, real database)', () => {
    const original = { ...customEnv };
    let app: INestApplication;
    let prisma: PrismaService;
    let jwt: JwtService;
    let admin: Awaited<ReturnType<typeof makeUser>>;
    let viewer: Awaited<ReturnType<typeof makeUser>>;
    let dir: string;
    let jobId: string;
    let seq = 0;

    beforeAll(async () => {
        dir = await fs.mkdtemp(join(tmpdir(), 'cv-e2e-'));
        Object.assign(customEnv, {
            UPLOADS_DIR: dir,
            STORAGE_DRIVER: 'local',
            API_PUBLIC_URL: 'http://api.test.local',
            ADMIN_PORTAL_URL: 'http://admin.test.local',
        });
        ({ app, prisma, jwt } = await bootAuditApp());
        admin = await makeUser(prisma, jwt, [P.AdminPortalApplicationsView, P.AdminPortalApplicationsUpdate], 'Hiring Partner');
        viewer = await makeUser(prisma, jwt, [P.AdminPortalApplicationsView], 'Viewer');
        const department = await prisma.jobDepartment.create({ data: { slug: `rv-d-${Date.now()}`, name: { ar: 'قسم', en: 'Team' } } });
        const job = await prisma.job.create({ data: { slug: `rv-j-${Date.now()}`, departmentId: department.id, employmentType: 'full_time' } as never });
        jobId = job.id;
    });
    afterAll(async () => {
        await app?.close();
        Object.assign(customEnv, original);
        await fs.rm(dir, { recursive: true, force: true });
    });
    afterEach(() => jest.restoreAllMocks());

    const http = () => request(app.getHttpServer());

    async function seed(extra: { resumeName?: string; status?: string } = {}) {
        const resumeName = extra.resumeName ?? 'cv.pdf';
        const key = `${PRIVATE_KEY_PREFIX}e2e/${Date.now()}-${++seq}-${resumeName}`;
        const storage = new LocalStorage();
        await storage.put(key, Buffer.from('%PDF-1.4 cv'), { contentType: 'application/pdf', isPrivate: true });
        return prisma.jobApplication.create({
            data: {
                jobId,
                fullName: 'Candidate',
                email: `rv-${Date.now()}-${seq}@test.local`,
                mobile: '+966501234567',
                resumeKey: storage.urlForKey(key),
                resumeName,
                resumeSize: 11,
                status: (extra.status ?? 'pending') as never,
            } as never,
        });
    }
    const link = (id: string, disposition?: string, token = admin.token) =>
        http()
            .get(`/api/admin/applications/${id}/resume?format=json${disposition ? `&disposition=${disposition}` : ''}`)
            .set('Authorization', token);
    const bulk = (body: object, token = admin.token) => http().post('/api/admin/applications/bulk').set('Authorization', token).send(body);
    const events = (action: string, targetId?: string) => prisma.auditEvent.count({ where: { action, targetId } });
    const pathOf = (url: string) => url.replace('http://api.test.local', '');

    it('shows a PDF inline with a link the admin may frame, and records it as a view', async () => {
        const application = await seed();
        const res = await link(application.id, 'inline', viewer.token).expect(200);
        expect(res.body.expiresIn).toBe(300);
        expect(await events('cv.view', application.id)).toBe(1);
        expect(await events('cv.download', application.id)).toBe(0);

        // The file route behind the security headers the real server adds.
        const file = await withSecurityHeaders(pathOf(res.body.url));
        expect(file.status).toBe(200);
        expect(file.headers['content-type']).toBe('application/pdf');
        expect(file.headers['content-disposition']).toMatch(/^inline;/);
        expect(file.headers['content-security-policy']).toBe('frame-ancestors http://admin.test.local');
        expect(file.headers['x-frame-options']).toBeUndefined();
    });

    it('keeps the download as an attachment that cannot be framed', async () => {
        const application = await seed();
        const res = await link(application.id).expect(200);
        expect(await events('cv.download', application.id)).toBe(1);
        const file = await withSecurityHeaders(pathOf(res.body.url));
        expect(file.headers['content-disposition']).toMatch(/^attachment;/);
        expect(file.headers['x-frame-options']).toBe('DENY');
        expect(file.headers['content-security-policy']).toContain("frame-ancestors 'none'");
    });

    it('refuses to show a Word file, and records nothing', async () => {
        const application = await seed({ resumeName: 'cv.docx' });
        await link(application.id, 'inline').expect(415);
        expect(await events('cv.view', application.id)).toBe(0);
        await link(application.id).expect(200);
    });

    it('issues no link when the view cannot be recorded', async () => {
        const application = await seed();
        jest.spyOn(app.get(AuditService), 'record').mockRejectedValue(new Error('audit storage down'));
        const res = await link(application.id, 'inline').expect(500);
        expect(res.body.url).toBeUndefined();
    });

    it('rejects several applications at once, with one event each and a summary', async () => {
        const chosen = [await seed(), await seed({ status: 'reviewed' }), await seed({ status: 'shortlisted' })];
        const summaries = await events('application.bulk_update');
        const res = await bulk({ ids: chosen.map((a) => a.id), status: 'rejected' }).expect(200);
        expect(res.body.results).toEqual(chosen.map((a) => ({ id: a.id, ok: true })));
        for (const application of chosen) {
            expect((await prisma.jobApplication.findUniqueOrThrow({ where: { id: application.id } })).status).toBe('rejected');
            expect(await events('application.update', application.id)).toBe(1);
        }
        expect(await events('application.bulk_update')).toBe(summaries + 1);
    });

    it('moves what may move and names what may not', async () => {
        const ready = await seed({ status: 'reviewed' });
        const early = await seed();
        const gone = await seed();
        await prisma.jobApplication.delete({ where: { id: gone.id } });

        const res = await bulk({ ids: [ready.id, early.id, gone.id], status: 'shortlisted' }).expect(200);
        expect(res.body.results).toEqual([
            { id: ready.id, ok: true },
            { id: early.id, ok: false, error: 'It cannot move from Pending to Shortlisted' },
            { id: gone.id, ok: false, error: 'It no longer exists' },
        ]);
        expect((await prisma.jobApplication.findUniqueOrThrow({ where: { id: early.id } })).status).toBe('pending');
        expect(await events('application.update', early.id)).toBe(0);
    });

    it('refuses view-only users, an unknown status and no ids', async () => {
        const application = await seed();
        await bulk({ ids: [application.id], status: 'rejected' }, viewer.token).expect(403);
        await bulk({ ids: [application.id], status: 'archived' }).expect(400);
        await bulk({ ids: [], status: 'rejected' }).expect(400);
    });

    it('records a single status change with before and after', async () => {
        const application = await seed();
        await http().patch(`/api/admin/applications/${application.id}`).set('Authorization', admin.token).send({ status: 'reviewed' }).expect(200);
        const event = await prisma.auditEvent.findFirstOrThrow({ where: { action: 'application.update', targetId: application.id } });
        expect(event.changes).toEqual({ status: { from: 'pending', to: 'reviewed' } });
        expect(JSON.stringify(event)).not.toContain('Candidate');
    });

    /** GETs `path` from a server that sets the same security headers as main.ts in front of the application. */
    async function withSecurityHeaders(path: string) {
        const express = (await import('express')).default;
        const server = express();
        server.use(securityHeaders({ production: false }));
        server.use(app.getHttpAdapter().getInstance());
        const listening = createServer(server);
        try {
            return await request(listening).get(path);
        } finally {
            listening.close();
        }
    }
});
