import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { PermissionEnum as P, RoleViewModel } from '@repo/shared';
import request from 'supertest';
import { AppThrottlerGuard } from '@/common/app-throttler.guard';
import { PrismaService } from '@/prisma/prisma.service';
import { superAdminRole } from '@/roles/role-store';
import { bootAuditApp, makeUser } from './audit-e2e-helpers';

/** Feature 006, user stories 1 and 2: defining roles and giving each user one (quickstart Q2, Q3). */
describe('Roles (E2E, real database)', () => {
    let app: INestApplication;
    let prisma: PrismaService;
    let jwt: JwtService;
    type Person = Awaited<ReturnType<typeof makeUser>>;
    let partner: Person;
    let manager: Person;
    let seq = 0;

    const tag = () => `${Date.now().toString(36)}${++seq}`;
    const form = (permissions: P[] = [], extra: object = {}) => {
        const id = tag();
        return { nameAr: `محرر ${id}`, nameEn: `Editor ${id}`, permissions, ...extra };
    };
    const as = (who: Person) => {
        const call = (verb: 'get' | 'post' | 'put' | 'delete', path: string) =>
            request(app.getHttpServer())[verb](path).set('Authorization', who.token);
        return {
            list: () => call('get', '/api/admin/roles'),
            get: (id: string) => call('get', `/api/admin/roles/${id}`),
            create: (body: object) => call('post', '/api/admin/roles').send(body),
            update: (id: string, body: object) => call('put', `/api/admin/roles/${id}`).send(body),
            remove: (id: string) => call('delete', `/api/admin/roles/${id}`),
            assign: (userId: string, roleId: string) => call('put', `/api/admin/users/${userId}/role`).send({ roleId }),
            addUser: (body: object) => call('post', '/api/users/admin/create').send(body),
            deactivate: (id: string) => call('post', `/api/users/admin/active/${id}`).send({ isActive: false }),
            profile: () => call('get', '/api/auth/me'),
        };
    };
    const created = async (permissions: P[]) => {
        const body = form(permissions);
        return { ...body, id: (await as(partner).create(body).expect(201)).body.id as string };
    };

    beforeAll(async () => {
        jest.spyOn(AppThrottlerGuard.prototype, 'canActivate').mockResolvedValue(true);
        ({ app, prisma, jwt } = await bootAuditApp());
        partner = await makeUser(prisma, jwt, Object.values(P), 'Roles Partner');
        manager = await makeUser(
            prisma,
            jwt,
            [
                P.AdminPortalRolesView, P.AdminPortalRolesCreate, P.AdminPortalRolesUpdate, P.AdminPortalRolesDelete,
                P.AdminPortalUsersView, P.AdminPortalUsersCreate, P.AdminPortalUsersUpdate, P.AdminPortalUsersActivate,
                P.AdminPortalServicesView, P.AdminPortalServicesUpdate,
            ],
            'Roles Manager',
        );
    }, 60_000);
    afterAll(async () => {
        await app?.close();
        jest.restoreAllMocks();
    });

    it('creates a role, adds View to what needs it, and keeps it', async () => {
        const role = await created([P.AdminPortalServicesCreate, P.AdminPortalNewsPublish]);
        const { body } = await as(partner).get(role.id).expect(200);
        expect(body.permissions.sort()).toEqual(
            [P.AdminPortalServicesCreate, P.AdminPortalServicesView, P.AdminPortalNewsPublish, P.AdminPortalNewsView].sort(),
        );
        expect(body).toMatchObject({ nameEn: role.nameEn, userCount: 0, users: [], version: 1, editable: true });
    });

    it('refuses a second role with the same Arabic or English name, and names the field', async () => {
        const role = await created([]);
        for (const [field, value] of [['nameAr', role.nameAr], ['nameEn', role.nameEn.toUpperCase()]]) {
            const res = await as(partner).create(form([], { [field]: value })).expect(409);
            expect(res.body.errors).toEqual([expect.objectContaining({ field })]);
        }
    });

    it('refuses a save over someone else’s change', async () => {
        const role = await created([]);
        await as(partner).update(role.id, { ...role, version: 1 }).expect(200);
        await as(partner).update(role.id, { ...role, version: 1 }).expect(409);
    });

    it('does not delete a role in use, and names who holds it', async () => {
        const role = await created([]);
        const holder = await makeUser(prisma, jwt, [], 'Holder Person');
        await as(partner).assign(holder.id, role.id).expect(200);
        const res = await as(partner).remove(role.id).expect(409);
        expect(res.body.message).toContain('Holder Person');

        // A deleted account does not keep a role alive.
        await prisma.user.update({ where: { id: holder.id }, data: { isDeleted: true } });
        await as(partner).remove(role.id).expect(200);
        await as(partner).get(role.id).expect(404);
    });

    it('never lets Super Admin be changed or deleted', async () => {
        const root = await superAdminRole(prisma);
        await as(partner).update(root.id, { ...form(), version: root.version }).expect(403);
        await as(partner).remove(root.id).expect(403);
        const { body } = await as(partner).get(root.id).expect(200);
        expect(body).toMatchObject({ isSuperAdmin: true, editable: false });
        expect(body.permissions).toHaveLength(Object.values(P).length);
    });

    it('lets nobody grant, change or hand out more than they hold', async () => {
        await as(manager).create(form([P.AdminPortalLeadsErase])).expect(403);
        const stronger = await created([P.AdminPortalLeadsErase]);
        await as(manager).update(stronger.id, { ...form(), version: 1 }).expect(403);
        await as(manager).remove(stronger.id).expect(403);

        const person = await makeUser(prisma, jwt, [], 'Plain Person');
        await as(manager).assign(person.id, stronger.id).expect(403);
        await as(manager).assign(person.id, (await superAdminRole(prisma)).id).expect(403);
        await as(manager).assign(partner.id, stronger.id).expect(403);
        await as(manager).deactivate(partner.id).expect(403);

        const listed = (await as(manager).list().expect(200)).body as RoleViewModel[];
        expect(listed.find((role) => role.id === stronger.id)).toMatchObject({ assignable: false, editable: false });
    });

    it('does not let anyone change their own role', async () => {
        const own = (await prisma.user.findUniqueOrThrow({ where: { id: manager.id } })).roleId!;
        await as(manager).update(own, { ...form(), version: 1 }).expect(403);
        await as(manager).assign(manager.id, own).expect(400);
    });

    it('gives a new user a role; giving access needs the right to edit users', async () => {
        const withAccess = await created([P.AdminPortalServicesView]);
        const empty = await created([]);
        const addOnly = await makeUser(prisma, jwt, [P.AdminPortalUsersCreate, P.AdminPortalServicesView], 'Adds Only');
        const person = () => ({ fullName: 'New Colleague', email: `colleague-${tag()}@test.local` });

        await as(partner).addUser(person()).expect(400);
        await as(addOnly).addUser({ ...person(), roleId: withAccess.id }).expect(403);
        await as(addOnly).addUser({ ...person(), roleId: empty.id }).expect(201);
        const added = person();
        await as(manager).addUser({ ...added, roleId: withAccess.id }).expect(201);
        expect(await prisma.user.findUniqueOrThrow({ where: { email: added.email } })).toMatchObject({ roleId: withAccess.id });
    });

    it('applies a role change to a signed-in user on their next action', async () => {
        const viewer = await created([P.AdminPortalRedirectsView]);
        const person = await makeUser(prisma, jwt, [], 'Signed In');
        const redirects = () => request(app.getHttpServer()).get('/api/admin/redirects').set('Authorization', person.token);

        expect((await redirects()).status).toBe(403);
        await as(partner).assign(person.id, viewer.id).expect(200);
        expect((await redirects()).status).toBe(200);
        expect((await as(person).profile().expect(200)).body).toMatchObject({
            premissions: [P.AdminPortalRedirectsView],
            role: { id: viewer.id, nameEn: viewer.nameEn },
        });

        await as(partner).update(viewer.id, { ...viewer, permissions: [], version: 1 }).expect(200);
        expect((await redirects()).status).toBe(403);
    });

    it('keeps at least one active Super Admin', async () => {
        // A role with every tick is not the Super Admin role, but covers it: the one person who could try this.
        const everything = await created(Object.values(P));
        const root = await superAdminRole(prisma);
        const ticked = await makeUser(prisma, jwt, [], 'All Ticks');
        await prisma.user.update({ where: { id: ticked.id }, data: { roleId: everything.id } });

        const [first, ...rest] = await prisma.user.findMany({ where: { roleId: root.id, isActive: true, isDeleted: false } });
        const only = first ?? (await prisma.user.update({ where: { id: partner.id }, data: { roleId: root.id } }));
        const ids = rest.map((user) => user.id);
        await prisma.user.updateMany({ where: { id: { in: ids } }, data: { isActive: false } });
        try {
            await as(ticked).assign(only.id, everything.id).expect(409);
            await as(ticked).deactivate(only.id).expect(409);
            await request(app.getHttpServer()).delete(`/api/users/admin/${only.id}`).set('Authorization', ticked.token).expect(409);
        } finally {
            await prisma.user.updateMany({ where: { id: { in: ids } }, data: { isActive: true } });
        }
    });
});
