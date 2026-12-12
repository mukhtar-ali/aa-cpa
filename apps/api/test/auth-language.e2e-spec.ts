/**
 * Feature 005, Story 10 (T099): each admin saves their own interface language; new users start in Arabic.
 */
import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { PermissionEnum as P } from '@repo/shared';
import request from 'supertest';
import { PrismaService } from '@/prisma/prisma.service';
import { bootAuditApp, makeUser } from './audit-e2e-helpers';

describe('Admin interface language (E2E, real database)', () => {
    let app: INestApplication;
    let prisma: PrismaService;
    let jwt: JwtService;

    beforeAll(async () => {
        ({ app, prisma, jwt } = await bootAuditApp());
    });
    afterAll(async () => {
        await app?.close();
    });

    const http = () => request(app.getHttpServer());
    const me = async (token: string) => (await http().get('/api/auth/me').set('Authorization', token).expect(200)).body.adminLanguage;
    const choose = (adminLanguage: unknown, token?: string) => {
        const sent = http().post('/api/auth/update-language');
        return (token ? sent.set('Authorization', token) : sent).send({ adminLanguage });
    };

    it('starts a new user in Arabic and changes only their own choice', async () => {
        const one = await makeUser(prisma, jwt, [P.AdminPortalLeadsView], 'One');
        const two = await makeUser(prisma, jwt, [P.AdminPortalLeadsView], 'Two');
        expect(await me(one.token)).toBe('ar');

        await choose('en', one.token).expect(200);
        expect(await me(one.token)).toBe('en');
        expect(await me(two.token)).toBe('ar');
    });

    it('refuses an unknown language and a visitor', async () => {
        const user = await makeUser(prisma, jwt, [], 'Three');
        await choose('fr', user.token).expect(400);
        await choose('en').expect(401);
        expect(await me(user.token)).toBe('ar');
    });
});
