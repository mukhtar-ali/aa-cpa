import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import request from 'supertest';
import { PermissionEnum } from '@repo/shared';
import { PrismaService } from '@/prisma/prisma.service';
import { seedPages } from '../prisma/seed-content/pages';
import { bootAuditApp, makeUser } from './audit-e2e-helpers';

/**
 * The page editors through the real guard: a user needs only the permission of the section's own kind. (The route used to
 * list every section permission, and the guard requires all that are listed, so only holders of all of them got in.)
 */
describe('Section permissions (E2E, real database)', () => {
    let app: INestApplication;
    let prisma: PrismaService;
    let jwt: JwtService;

    beforeAll(async () => {
        ({ app, prisma, jwt } = await bootAuditApp());
    });
    afterAll(async () => {
        if (app) await app.close();
    });

    // A page no other spec asserts the saved content of.
    const data = (seedPages as Array<{ type: string; data: object }>).find((p) => p.type === 'legal-accessibility')!.data;
    const status = async (method: 'get' | 'put', type: string, token: string) => {
        const req = request(app.getHttpServer())[method](`/api/admin/sections/${type}`).set('Authorization', token);
        return (method === 'put' ? await req.send(data) : await req).status;
    };

    it('a content editor reads and saves pages, and nothing else', async () => {
        const editor = await makeUser(prisma, jwt, [PermissionEnum.AdminPortalPagesUpdate, PermissionEnum.AdminPortalPagesPublish], 'Content Editor');
        expect(await status('put', 'legal-accessibility', editor.token)).toBe(200);
        expect(await status('get', 'legal-accessibility', editor.token)).toBe(200);
        for (const type of ['estimator-config', 'spam-settings', 'notification-settings']) {
            expect(await status('get', type, editor.token)).toBe(403);
            expect(await status('put', type, editor.token)).toBe(403);
        }
    });

    it('a viewer reads pages and cannot save them; an estimator manager reaches only the estimator', async () => {
        const viewer = await makeUser(prisma, jwt, [PermissionEnum.AdminPortalPagesView], 'Content Viewer');
        expect(await status('get', 'legal-accessibility', viewer.token)).toBe(200);
        expect(await status('put', 'legal-accessibility', viewer.token)).toBe(403);
        const estimator = await makeUser(prisma, jwt, [PermissionEnum.AdminPortalEstimatorUpdate], 'Estimator');
        expect(await status('get', 'legal-accessibility', estimator.token)).toBe(403);
        expect(await status('put', 'legal-accessibility', estimator.token)).toBe(403);
    });

    it('refuses a signed-out request', async () => {
        expect(await status('get', 'legal-accessibility', 'Bearer nonsense')).toBe(401);
    });
});
