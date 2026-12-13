import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import request from 'supertest';
import { PermissionEnum } from '@repo/shared';
import { AuditService } from '@/audit/audit.service';
import { PrismaService } from '@/prisma/prisma.service';
import { SectionService } from '@/section/section.service';
import { roleForPermissions } from '@/roles/role-store';
import { asActor, bootAuditApp, makeUser } from './audit-e2e-helpers';

/**
 * Feature 005 T020 (spec edge case "fail closed"): when the audit event cannot be written, a sensitive action does not
 * go ahead and changes nothing. The audit write is made to fail for the whole app.
 */
describe('Audit fail-closed (E2E, real database)', () => {
    let app: INestApplication;
    let prisma: PrismaService;
    let jwt: JwtService;
    let admin: Awaited<ReturnType<typeof makeUser>>;
    const failing = { record: jest.fn().mockRejectedValue(new Error('audit storage down')) };
    const ar = (text: string) => ({ ar: text, en: text });
    let seq = 0;

    beforeAll(async () => {
        ({ app, prisma, jwt } = await bootAuditApp((builder) => builder.overrideProvider(AuditService).useValue(failing)));
        admin = await makeUser(prisma, jwt, Object.values(PermissionEnum), 'Partner Admin');
    });
    afterAll(async () => {
        if (app) await app.close();
    });

    const http = () => request(app.getHttpServer());
    const fails = (res: { status: number }) => expect(res.status).toBeGreaterThanOrEqual(500);

    async function seedApplication(email: string) {
        const department = await prisma.jobDepartment.create({ data: { slug: `fc-d-${++seq}-${Date.now()}`, name: ar('قسم') } });
        const job = await prisma.job.create({ data: { slug: `fc-j-${seq}-${Date.now()}`, departmentId: department.id, employmentType: 'full_time' } as never });
        return prisma.jobApplication.create({
            data: { jobId: job.id, fullName: 'Applicant', email, mobile: '0500000000', resumeKey: 'resumes/none.pdf', resumeName: 'cv.pdf', resumeSize: 10 } as never,
        });
    }

    it('issues no CV link', async () => {
        const application = await seedApplication(`fc-cv-${++seq}@test.local`);
        const res = await http().get(`/api/admin/applications/${application.id}/resume?format=json`).set('Authorization', admin.token);
        fails(res);
        expect(res.body?.url).toBeUndefined();
    });

    it('returns no PDPL export', async () => {
        const email = `fc-export-${++seq}@test.local`;
        await seedApplication(email);
        const res = await http().post('/api/admin/privacy/export').set('Authorization', admin.token).send({ email });
        fails(res);
        expect(JSON.stringify(res.body)).not.toContain('Applicant');
    });

    it('erases nothing', async () => {
        const email = `fc-erase-${++seq}@test.local`;
        await seedApplication(email);
        fails(await http().post('/api/admin/privacy/erase').set('Authorization', admin.token).send({ email, confirm: true }));
        expect(await prisma.jobApplication.count({ where: { email } })).toBe(1);
        expect(await prisma.erasureLog.count({ where: { requestedById: admin.id } })).toBe(0);
    });

    it('does not save estimator pricing', async () => {
        await prisma.section.upsert({ where: { type: 'estimator-config' }, update: { data: { baseFee: 1000 } }, create: { type: 'estimator-config', data: { baseFee: 1000 } } });
        await expect(asActor(admin, () => app.get(SectionService).updateSection('estimator-config', { baseFee: 9999 }))).rejects.toThrow('audit storage down');
        expect((await prisma.section.findUnique({ where: { type: 'estimator-config' } }))?.data).toEqual({ baseFee: 1000 });
    });

    it('leaves an office unpublished and present', async () => {
        const office = await prisma.office.create({ data: { city: ar('الرياض'), address: ar('العنوان'), isPublished: false } });
        fails(await http().put(`/api/admin/offices/${office.id}`).set('Authorization', admin.token).send({ city: ar('الرياض'), address: ar('العنوان'), isPublished: true }));
        fails(await http().delete(`/api/admin/offices/${office.id}`).set('Authorization', admin.token));
        expect(await prisma.office.findUnique({ where: { id: office.id } })).toMatchObject({ isPublished: false, isDeleted: false });
    });

    it('leaves a service unpublished', async () => {
        const service = await prisma.service.create({
            data: { slug: `fc-svc-${++seq}-${Date.now()}`, translations: { create: [{ language: 'ar', title: 'تدقيق', summary: 'ملخص' }, { language: 'en', title: 'Audit', summary: 'Summary' }] } } as never,
        });
        fails(await http().patch(`/api/admin/services/${service.id}/publish`).set('Authorization', admin.token).send({ isPublished: true }));
        expect((await prisma.service.findUnique({ where: { id: service.id } }))?.isPublished).toBe(false);
    });

    it('does not change a role or delete a user', async () => {
        const target = await makeUser(prisma, jwt, []);
        const viewer = await roleForPermissions(prisma, [PermissionEnum.AdminPortalLeadsView]);
        const before = await prisma.user.findUniqueOrThrow({ where: { id: target.id } });
        fails(await http().put(`/api/admin/users/${target.id}/role`).set('Authorization', admin.token).send({ roleId: viewer.id }));
        fails(await http().delete(`/api/users/admin/${target.id}`).set('Authorization', admin.token));
        expect(await prisma.user.findUnique({ where: { id: target.id } })).toMatchObject({ roleId: before.roleId, isDeleted: false, isActive: true });
    });
});
