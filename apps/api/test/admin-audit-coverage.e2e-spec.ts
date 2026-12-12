import { ResourceService } from '@/resource/resource.service';
import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import request from 'supertest';
import { AUDIT_ACTIONS, PermissionEnum } from '@repo/shared';
import { PrismaService } from '@/prisma/prisma.service';
import { roleForPermissions } from '@/roles/role-store';
import { SectionService } from '@/section/section.service';
import { CreateServiceService } from '@/service/services/create-service.service';
import { UpdateServiceService } from '@/service/services/update-service.service';
import { PublishServiceService } from '@/service/services/publish-service.service';
import { DeleteServiceService } from '@/service/services/delete-service.service';
import { CreateSectorService } from '@/sector/services/create-sector.service';
import { UpdateSectorService } from '@/sector/services/update-sector.service';
import { PublishSectorService } from '@/sector/services/publish-sector.service';
import { DeleteSectorService } from '@/sector/services/delete-sector.service';
import { CreateNewsService } from '@/news/services/create-news.service';
import { UpdateNewsService } from '@/news/services/update-news.service';
import { PublishNewsService } from '@/news/services/publish-news.service';
import { DeleteNewsService } from '@/news/services/delete-news.service';
import { CreateJobService } from '@/careers/services/create-job.service';
import { UpdateJobService } from '@/careers/services/update-job.service';
import { PublishJobService } from '@/careers/services/publish-job.service';
import { DeleteJobService } from '@/careers/services/delete-job.service';
import { OfficesService } from '@/reference/services/offices.service';
import { FaqsService } from '@/reference/services/faqs.service';
import { TestimonialsService } from '@/reference/services/testimonials.service';
import { ClientLogosService } from '@/reference/services/client-logos.service';
import { CredentialsService } from '@/reference/services/credentials.service';
import { AuthorsService } from '@/news/authors/authors.service';
import { ArticleCategoriesService } from '@/news/categories/article-categories.service';
import { JobDepartmentsService } from '@/careers/departments/job-departments.service';
import { asActor, bootAuditApp, makeUser } from './audit-e2e-helpers';

/**
 * Feature 005 T019/T022 (SC-002): every audit action, performed for real against the test database, writes exactly one
 * event with the right actor, item and (for changes) before/after values. A new action fails the last test until it
 * has a row here or is listed as belonging to a later batch.
 */
const LATER_BATCHES = new Set<string>([
    'admin.write', // generic fallback, covered by the interceptor unit test
    'audit.prune', // scheduled job, covered by audit-prune.cron.spec.ts
    'user.permissions', // no longer written (feature 006: roles replaced per-user permissions); kept for past events
]);

const ar = (text: string) => ({ ar: text, en: `${text} (en)` });
const image = { url: '/uploads/x.png', width: 10, height: 10, alt: ar('صورة') };

describe('Audit coverage: one event per action (E2E, real database)', () => {
    let app: INestApplication;
    let prisma: PrismaService;
    let jwt: JwtService;
    let admin: Awaited<ReturnType<typeof makeUser>>;
    const covered = new Set<string>();

    beforeAll(async () => {
        ({ app, prisma, jwt } = await bootAuditApp());
        admin = await makeUser(prisma, jwt, Object.values(PermissionEnum), 'Partner Admin');
    });
    afterAll(async () => {
        if (app) await app.close();
    });
    // Specs run in parallel on one database: nothing is deleted. A row only looks at the admin's events written since
    // its last mark().
    let before = new Set<string>();
    const mark = async () => {
        before = new Set((await prisma.auditEvent.findMany({ where: { actorId: admin.id }, select: { id: true } })).map((e) => e.id));
    };
    beforeEach(async () => {
        await mark();
    });

    const http = () => request(app.getHttpServer());
    const as = <T>(fn: () => Promise<T>) => asActor(admin, fn);

    /** Exactly one event for `action` since the test began, by the admin unless said otherwise. */
    async function one(action: string, match: Record<string, unknown> = {}) {
        const events = (await prisma.auditEvent.findMany({ where: { action, actorId: admin.id } })).filter((e) => !before.has(e.id));
        expect(events).toHaveLength(1);
        expect(events[0]).toMatchObject({ actorId: admin.id, actorName: 'Partner Admin', actorKind: 'user', ...match });
        return events[0];
    }

    function row(action: string, name: string, fn: () => Promise<void>) {
        covered.add(action);
        it(`${action}: ${name}`, fn);
    }

    // ---------- Content: every type through its own service ----------
    type Driver = {
        type: string;
        create: () => Promise<string>;
        update: (id: string) => Promise<unknown>;
        publish?: (id: string, on: boolean) => Promise<unknown>;
        remove: (id: string) => Promise<unknown>;
    };
    const get = <T>(cls: new (...args: never[]) => T) => app.get(cls as never) as T;
    let seq = 0;
    const slug = (base: string) => `${base}-${Date.now().toString(36)}-${++seq}`;

    const drivers: Driver[] = [
        {
            type: 'service',
            create: async () => (await get(CreateServiceService).create({ slug: slug('svc'), title: ar('تدقيق'), summary: ar('ملخص') } as never)).id,
            update: (id) => prisma.service.findUniqueOrThrow({ where: { id } }).then((s) => get(UpdateServiceService).update(id, { slug: s.slug, title: ar('تدقيق محدث'), summary: ar('ملخص') } as never)),
            publish: (id, on) => get(PublishServiceService).publish(id, on),
            remove: (id) => get(DeleteServiceService).delete(id),
        },
        {
            type: 'sector',
            create: async () => (await get(CreateSectorService).execute({ slug: slug('sec'), title: ar('قطاع'), summary: ar('ملخص'), serviceIds: [] } as never)).id,
            update: (id) => prisma.sector.findUniqueOrThrow({ where: { id } }).then((s) => get(UpdateSectorService).execute(id, { slug: s.slug, title: ar('قطاع محدث'), summary: ar('ملخص'), serviceIds: [] } as never)),
            publish: (id, on) => get(PublishSectorService).publish(id, on),
            remove: (id) => get(DeleteSectorService).delete(id),
        },
        {
            type: 'article',
            create: async () => (await get(CreateNewsService).execute({ slug: slug('art'), title: ar('مقال'), excerpt: ar('مقتطف'), body: ar('نص') } as never)).id,
            update: (id) => prisma.news.findUniqueOrThrow({ where: { id } }).then((n) => get(UpdateNewsService).execute(id, { slug: n.slug, title: ar('مقال محدث'), excerpt: ar('مقتطف'), body: ar('نص') } as never)),
            publish: (id, on) => get(PublishNewsService).publish(id, on),
            remove: (id) => get(DeleteNewsService).execute(id),
        },
        {
            type: 'job',
            create: async () => (await get(CreateJobService).execute({ slug: slug('job'), title: ar('محاسب'), employmentType: 'full_time', description: ar('وصف') } as never)).id,
            update: (id) => prisma.job.findUniqueOrThrow({ where: { id } }).then((j) => get(UpdateJobService).execute(id, { slug: j.slug, title: ar('محاسب أول'), departmentId: j.departmentId, employmentType: 'full_time', description: ar('وصف') } as never)),
            publish: (id, on) => get(PublishJobService).publish(id, on),
            remove: (id) => get(DeleteJobService).execute(id),
        },
        {
            type: 'office',
            create: async () => (await get(OfficesService).create({ city: ar('الرياض'), address: ar('العنوان'), isPublished: false } as never)).id,
            update: (id) => get(OfficesService).update(id, { city: ar('جدة'), address: ar('العنوان') } as never),
            publish: (id, on) => get(OfficesService).update(id, { city: ar('جدة'), address: ar('العنوان'), isPublished: on } as never),
            remove: (id) => get(OfficesService).delete(id),
        },
        {
            type: 'faq',
            create: async () => (await get(FaqsService).create({ question: ar('سؤال'), answer: ar('جواب'), scope: 'global', isPublished: false } as never)).id,
            update: (id) => get(FaqsService).update(id, { question: ar('سؤال محدث'), answer: ar('جواب'), scope: 'global' } as never),
            publish: (id, on) => get(FaqsService).update(id, { question: ar('سؤال محدث'), answer: ar('جواب'), scope: 'global', isPublished: on } as never),
            remove: (id) => get(FaqsService).delete(id),
        },
        {
            type: 'testimonial',
            create: async () => (await get(TestimonialsService).create({ quote: ar('رائع'), name: ar('عميل'), role: ar('مدير'), rating: 5, isPublished: false } as never)).id,
            update: (id) => get(TestimonialsService).update(id, { quote: ar('ممتاز'), name: ar('عميل'), role: ar('مدير'), rating: 5 } as never),
            publish: (id, on) => get(TestimonialsService).update(id, { quote: ar('ممتاز'), name: ar('عميل'), role: ar('مدير'), rating: 5, isPublished: on } as never),
            remove: (id) => get(TestimonialsService).delete(id),
        },
        {
            type: 'client_logo',
            create: async () => (await get(ClientLogosService).create({ name: 'Client Co', logo: image, isPublished: false } as never)).id,
            update: (id) => get(ClientLogosService).update(id, { name: 'Client Co 2', logo: image } as never),
            publish: (id, on) => get(ClientLogosService).update(id, { name: 'Client Co 2', logo: image, isPublished: on } as never),
            remove: (id) => get(ClientLogosService).delete(id),
        },
        {
            type: 'credential',
            create: async () => (await get(CredentialsService).create({ name: ar('اعتماد'), logo: image, isPublished: false } as never)).id,
            update: (id) => get(CredentialsService).update(id, { name: ar('اعتماد محدث'), logo: image } as never),
            publish: (id, on) => get(CredentialsService).update(id, { name: ar('اعتماد محدث'), logo: image, isPublished: on } as never),
            remove: (id) => get(CredentialsService).delete(id),
        },
        {
            type: 'author',
            create: async () => (await get(AuthorsService).create({ name: ar('كاتب'), role: ar('شريك'), bio: ar('نبذة') } as never)).id,
            update: (id) => get(AuthorsService).update(id, { name: ar('كاتب محدث'), role: ar('شريك'), bio: ar('نبذة') } as never),
            remove: (id) => get(AuthorsService).delete(id),
        },
        {
            type: 'article_category',
            create: async () => (await get(ArticleCategoriesService).create({ slug: slug('cat'), name: ar('تصنيف') } as never)).id,
            update: (id) => prisma.articleCategory.findUniqueOrThrow({ where: { id } }).then((c) => get(ArticleCategoriesService).update(id, { slug: c.slug, name: ar('تصنيف محدث') } as never)),
            remove: (id) => get(ArticleCategoriesService).delete(id),
        },
        {
            type: 'job_department',
            create: async () => (await get(JobDepartmentsService).create({ slug: slug('dep'), name: ar('قسم') } as never)).id,
            update: (id) => prisma.jobDepartment.findUniqueOrThrow({ where: { id } }).then((d) => get(JobDepartmentsService).update(id, { slug: d.slug, name: ar('قسم محدث') } as never)),
            remove: (id) => get(JobDepartmentsService).delete(id),
        },
    ];

    for (const driver of drivers) {
        row('content.create', `${driver.type} create`, async () => {
            const id = await as(driver.create);
            const event = await one('content.create', { targetType: driver.type, targetId: id });
            expect(event.targetLabel).toBeTruthy();
            expect(event.changes).not.toBeNull();
        });
        row('content.update', `${driver.type} update names the changed fields`, async () => {
            const id = await as(driver.create);
            await mark();
            await as(() => driver.update(id));
            const event = await one('content.update', { targetType: driver.type, targetId: id });
            expect(event.targetLabel).toBeTruthy();
            expect(Object.keys(event.changes as object).length).toBeGreaterThan(0);
        });
        if (driver.publish) {
            row('content.publish', `${driver.type} publish`, async () => {
                const id = await as(driver.create);
                await mark();
                await as(() => driver.publish!(id, true));
                await one('content.publish', { targetType: driver.type, targetId: id, changes: { isPublished: { from: false, to: true } } });
            });
            row('content.unpublish', `${driver.type} unpublish`, async () => {
                const id = await as(driver.create);
                await as(() => driver.publish!(id, true));
                await mark();
                await as(() => driver.publish!(id, false));
                await one('content.unpublish', { targetType: driver.type, targetId: id });
            });
        }
        row('content.delete', `${driver.type} delete`, async () => {
            const id = await as(driver.create);
            await mark();
            await as(() => driver.remove(id));
            await one('content.delete', { targetType: driver.type, targetId: id });
        });
    }

    row('content.reorder', 'one event for a saved order (all seven endpoints: admin-reorder.e2e-spec.ts)', async () => {
        const first = await prisma.office.create({ data: { city: ar('جدة'), address: ar('شارع'), order: 900_100 } });
        const second = await prisma.office.create({ data: { city: ar('الدمام'), address: ar('شارع'), order: 900_101 } });
        await as(() => app.get(OfficesService).reorder([{ id: second.id, order: 900_100 }, { id: first.id, order: 900_101 }]));
        await one('content.reorder', { targetType: 'office', targetId: null, meta: { count: 2 } });
    });

    // ---------- Sections, settings, estimator ----------
    row('section.update', 'a page section', async () => {
        await as(() => app.get(SectionService).updateSection('legal-privacy', { title: ar('الخصوصية') }));
        await one('section.update', { targetType: 'section', targetId: 'legal-privacy' });
    });
    row('settings.update', 'spam settings, no secrets in the changes', async () => {
        await as(() => app.get(SectionService).updateSection('spam-settings', { minFillMs: 1000, turnstileSecretKey: 'old-secret' }));
        await mark();
        await as(() => app.get(SectionService).updateSection('spam-settings', { minFillMs: 2000, turnstileSecretKey: 'new-secret' }));
        const event = await one('settings.update', { targetType: 'settings', targetId: 'spam-settings' });
        expect(event.changes).toEqual({ minFillMs: { from: 1000, to: 2000 } });
        expect(JSON.stringify(event)).not.toMatch(/secret/i);
    });
    row('estimator.update', 'pricing change with from/to and no section.update for the same save', async () => {
        await as(() => app.get(SectionService).updateSection('estimator-config', { baseFee: 1000 }));
        await mark();
        await as(() => app.get(SectionService).updateSection('estimator-config', { baseFee: 1200 }));
        await one('estimator.update', { targetType: 'estimator', changes: { baseFee: { from: 1000, to: 1200 } } });
        const sectionEvents = await prisma.auditEvent.findMany({ where: { action: 'section.update', actorId: admin.id, targetId: 'estimator-config' } });
        expect(sectionEvents.filter((e) => !before.has(e.id))).toHaveLength(0);
    });

    // ---------- Redirects (through the API) ----------
    row('redirect.create', 'via the API', async () => {
        const res = await http().post('/api/admin/redirects').set('Authorization', admin.token).send({ fromPath: `/audit-coverage-${++seq}`, toPath: '/ar/new', type: 'permanent' }).expect(201);
        await one('redirect.create', { targetType: 'redirect', targetId: res.body.id, targetLabel: res.body.fromPath });
    });
    row('redirect.update', 'via the API', async () => {
        const created = await http().post('/api/admin/redirects').set('Authorization', admin.token).send({ fromPath: `/audit-coverage-${++seq}`, toPath: '/ar/new', type: 'permanent' }).expect(201);
        await mark();
        await http().put(`/api/admin/redirects/${created.body.id}`).set('Authorization', admin.token).send({ fromPath: created.body.fromPath, toPath: '/ar/newer', type: 'temporary' }).expect(200);
        await one('redirect.update', { targetId: created.body.id, changes: { toPath: { from: '/ar/new', to: '/ar/newer' }, type: { from: 'permanent', to: 'temporary' } } });
    });
    row('redirect.delete', 'via the API', async () => {
        const created = await http().post('/api/admin/redirects').set('Authorization', admin.token).send({ fromPath: `/audit-coverage-${++seq}`, toPath: '/ar/new', type: 'permanent' }).expect(201);
        await mark();
        expect((await http().delete(`/api/admin/redirects/${created.body.id}`).set('Authorization', admin.token)).status).toBeLessThan(300);
        await one('redirect.delete', { targetId: created.body.id });
    });
    row('redirect.import', 'a CSV import is one event', async () => {
        const csv = `from,to,type\n/imp-${++seq}-a,/ar/a,permanent\n/imp-${seq}-b,/ar/b,temporary\n`;
        expect((await http().post('/api/admin/redirects/import').set('Authorization', admin.token).attach('file', Buffer.from(csv), 'r.csv')).status).toBeLessThan(300);
        await one('redirect.import', { targetType: 'redirect', meta: { rows: 2 } });
    });

    // ---------- Users (through the API) ----------
    row('user.create', 'via the API, labelled with the name and never the email', async () => {
        await http().post('/api/users/admin/create').set('Authorization', admin.token).send({ fullName: 'New Staff', email: `new-${++seq}@test.local`, roleId: (await roleForPermissions(prisma, [])).id }).expect(201);
        const event = await one('user.create', { targetType: 'user', targetLabel: 'New Staff' });
        expect(JSON.stringify(event)).not.toContain('@test.local');
    });
    row('user.role', 'via the API, with from/to', async () => {
        const target = await makeUser(prisma, jwt, []);
        const viewer = await roleForPermissions(prisma, [PermissionEnum.AdminPortalLeadsView]);
        await http().put(`/api/admin/users/${target.id}/role`).set('Authorization', admin.token).send({ roleId: viewer.id }).expect(200);
        await one('user.role', { targetId: target.id, changes: { role: { from: (await roleForPermissions(prisma, [])).nameEn, to: viewer.nameEn } } });
    });
    const newRole = () => ({ nameAr: `دور ${Date.now()}-${++seq}`, nameEn: `Coverage role ${Date.now()}-${seq}`, permissions: [PermissionEnum.AdminPortalLeadsView] });
    const createRole = async () => (await http().post('/api/admin/roles').set('Authorization', admin.token).send(newRole()).expect(201)).body.id as string;
    row('role.create', 'via the API', async () => {
        const id = await createRole();
        await one('role.create', { targetType: 'role', targetId: id });
    });
    row('role.update', 'via the API, with the ticks before and after', async () => {
        const id = await createRole();
        await mark();
        await http().put(`/api/admin/roles/${id}`).set('Authorization', admin.token).send({ ...newRole(), permissions: [], version: 1 }).expect(200);
        await one('role.update', { targetId: id, changes: { permissions: { from: [PermissionEnum.AdminPortalLeadsView], to: [] } } });
    });
    row('role.delete', 'via the API', async () => {
        const id = await createRole();
        await mark();
        await http().delete(`/api/admin/roles/${id}`).set('Authorization', admin.token).expect(200);
        await one('role.delete', { targetId: id });
    });
    row('user.deactivate', 'via the API', async () => {
        const target = await makeUser(prisma, jwt, []);
        await http().post(`/api/users/admin/active/${target.id}`).set('Authorization', admin.token).send({ isActive: false }).expect(201);
        await one('user.deactivate', { targetId: target.id, changes: { isActive: { from: true, to: false } } });
    });
    row('user.update', 'reactivation via the API', async () => {
        const target = await makeUser(prisma, jwt, []);
        await prisma.user.update({ where: { id: target.id }, data: { isActive: false } });
        await http().post(`/api/users/admin/active/${target.id}`).set('Authorization', admin.token).send({ isActive: true }).expect(201);
        await one('user.update', { targetId: target.id, changes: { isActive: { from: false, to: true } } });
    });
    row('user.delete', 'via the API', async () => {
        const target = await makeUser(prisma, jwt, []);
        await http().delete(`/api/users/admin/${target.id}`).set('Authorization', admin.token).expect(200);
        await one('user.delete', { targetId: target.id });
    });

    // ---------- Sign-in attempts (LoginAttempt rows, read through the log) ----------
    row('auth.sign_in.failure', 'found by the attempted email', async () => {
        const email = `ghost-${++seq}@test.local`;
        await http().post('/api/auth/login').send({ email, password: 'Wrong-pass-1' });
        const res = await http().get(`/api/admin/audit?q=${encodeURIComponent(email)}`).set('Authorization', admin.token).expect(200);
        expect(res.body.items).toHaveLength(1);
        expect(res.body.items[0]).toMatchObject({ action: 'auth.sign_in.failure', actorKind: 'anonymous', targetLabel: email });
    });
    row('auth.sign_in.success', 'found by the email', async () => {
        const email = `signin-${++seq}@test.local`;
        const password = 'Correct-pass-1!';
        const user = await prisma.user.create({ data: { fullName: 'Signer', email, username: `signer_${seq}`, password: await bcrypt.hash(password, 10), permissions: [] } });
        expect((await http().post('/api/auth/login').send({ email, password })).status).toBeLessThan(300);
        const res = await http().get(`/api/admin/audit?q=${encodeURIComponent(email)}`).set('Authorization', admin.token).expect(200);
        expect(res.body.items).toHaveLength(1);
        expect(res.body.items[0]).toMatchObject({ action: 'auth.sign_in.success', actorId: user.id, actorName: 'Signer' });
    });

    // ---------- Privacy and documents ----------
    async function seedApplication(email: string) {
        const department = await prisma.jobDepartment.create({ data: { slug: slug('d'), name: ar('قسم') } });
        const job = await prisma.job.create({ data: { slug: slug('j'), departmentId: department.id, employmentType: 'full_time' } as never });
        return prisma.jobApplication.create({
            data: { jobId: job.id, fullName: 'Applicant', email, mobile: '0500000000', resumeKey: 'resumes/none.pdf', resumeName: 'cv.pdf', resumeSize: 10 } as never,
        });
    }
    row('cv.download', 'a signed CV link is recorded against the application', async () => {
        const application = await seedApplication(`cv-${++seq}@test.local`);
        await http().get(`/api/admin/applications/${application.id}/resume?format=json`).set('Authorization', admin.token).expect(200);
        const event = await one('cv.download', { targetType: 'application', targetId: application.id });
        expect(JSON.stringify(event)).not.toContain('Applicant');
    });
    row('cv.view', 'the inline viewer is recorded apart from a download', async () => {
        const application = await seedApplication(`cvv-${++seq}@test.local`);
        await http().get(`/api/admin/applications/${application.id}/resume?format=json&disposition=inline`).set('Authorization', admin.token).expect(200);
        await one('cv.view', { targetType: 'application', targetId: application.id });
    });
    row('application.update', 'a status change, with before and after', async () => {
        const application = await seedApplication(`au-${++seq}@test.local`);
        await http().patch(`/api/admin/applications/${application.id}`).set('Authorization', admin.token).send({ status: 'reviewed' }).expect(200);
        await one('application.update', { targetType: 'application', targetId: application.id, changes: { status: { from: 'pending', to: 'reviewed' } } });
    });
    row('application.bulk_update', 'one summary for the whole action', async () => {
        const application = await seedApplication(`ab-${++seq}@test.local`);
        await http().post('/api/admin/applications/bulk').set('Authorization', admin.token).send({ ids: [application.id], status: 'rejected' }).expect(200);
        await one('application.bulk_update', { targetType: 'application', meta: { count: 1, ids: [application.id], status: 'rejected' } });
    });
    const seedAsset = () =>
        prisma.mediaAsset.create({
            data: {
                url: `http://localhost:3001/uploads/2026-01-01/audit-${Date.now()}-${++seq}.webp`,
                storageKey: `nest-next-starter/uploads/2026-01-01/audit-${seq}.webp`,
                fileName: 'audit.webp',
                mimeType: 'image/webp',
                sizeBytes: 1,
            },
        });
    row('media.alt_update', 'a new description, with before and after', async () => {
        const asset = await seedAsset();
        await http().patch(`/api/admin/media/${asset.id}`).set('Authorization', admin.token).send({ altAr: 'واجهة', altEn: 'Front' }).expect(200);
        await one('media.alt_update', { targetType: 'media', targetId: asset.id, changes: { altAr: { from: '', to: 'واجهة' }, altEn: { from: '', to: 'Front' } } });
    });
    row('media.delete', 'an unused image removed', async () => {
        const asset = await seedAsset();
        jest.spyOn(app.get(ResourceService), 'deleteStoredFile').mockResolvedValueOnce();
        await http().delete(`/api/admin/media/${asset.id}`).set('Authorization', admin.token).expect(204);
        await one('media.delete', { targetType: 'media', targetId: asset.id });
    });
    row('revision.restore', 'an earlier legal page saved again', async () => {
        const data = { version: '1', hero: { title: { ar: 'ا', en: 'Audit' } }, summary: [], sections: [] };
        const revision = await prisma.contentRevision.create({ data: { entityKey: 'legal-accessibility', data } });
        await http().post(`/api/admin/revisions/legal-accessibility/${revision.id}/restore`).set('Authorization', admin.token).expect(200);
        await one('revision.restore', { targetType: 'section', targetId: 'legal-accessibility' });
    });
    row('privacy.export', 'with the email hash and never the email', async () => {
        const email = `subject-${++seq}@test.local`;
        await http().post('/api/admin/privacy/export').set('Authorization', admin.token).send({ email }).expect(200);
        const event = await one('privacy.export', { targetType: 'privacy', targetId: expect.stringMatching(/^[a-f0-9]{64}$/) });
        expect(JSON.stringify(event)).not.toContain(email);
    });
    row('privacy.erase', 'with the erasure log id and the email hash', async () => {
        const email = `erase-${++seq}@test.local`;
        await http().post('/api/admin/privacy/erase').set('Authorization', admin.token).send({ email, confirm: true }).expect(200);
        const event = await one('privacy.erase', { targetType: 'privacy', meta: expect.objectContaining({ erasureLogId: expect.any(String), emailHash: expect.stringMatching(/^[a-f0-9]{64}$/) }) });
        expect(JSON.stringify(event)).not.toContain(email);
    });
    row('audit.export', 'the export records itself', async () => {
        await http().get('/api/admin/audit/export.csv').set('Authorization', admin.token).expect(200);
        await one('audit.export', { targetType: 'audit' });
    });

    const system = (body: object) =>
        http().put('/api/admin/system/maintenance').set('Authorization', admin.token).send(body).expect(200);

    row('system.maintenance_on', 'maintenance switched on', async () => {
        await system({ enabled: true });
        await one('system.maintenance_on', { targetType: 'system' });
    });
    row('system.maintenance_off', 'maintenance switched off', async () => {
        await system({ enabled: false });
        await one('system.maintenance_off', { targetType: 'system' });
    });
    row('system.refresh', 'public site refreshed', async () => {
        await http().post('/api/admin/system/refresh').set('Authorization', admin.token).expect(200);
        await one('system.refresh', { targetType: 'system' });
    });

    const seedLead = () =>
        prisma.contact.create({ data: { fullName: 'Audited Lead', email: `lead-${++seq}@test.local`, mobile: '+966500000000' } });

    row('lead.update', 'a status change, with before and after', async () => {
        const lead = await seedLead();
        await http().patch(`/api/admin/leads/${lead.id}`).set('Authorization', admin.token).send({ status: 'contacted' }).expect(200);
        await one('lead.update', { targetType: 'lead', targetId: lead.id, changes: { status: { from: 'new', to: 'contacted' } } });
    });
    row('lead.bulk_update', 'one summary for the whole action', async () => {
        const lead = await seedLead();
        await http().post('/api/admin/leads/bulk').set('Authorization', admin.token).send({ ids: [lead.id], status: 'qualified' }).expect(200);
        await one('lead.bulk_update', { targetType: 'lead', meta: { count: 1, ids: [lead.id], status: 'qualified' } });
    });

    it('covers every audit action or lists it under a later batch', () => {
        const missing = AUDIT_ACTIONS.filter((action) => !covered.has(action) && !LATER_BATCHES.has(action));
        expect(missing).toEqual([]);
    });
});
