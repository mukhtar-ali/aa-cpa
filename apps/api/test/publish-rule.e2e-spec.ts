import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { PermissionEnum as P } from '@repo/shared';
import request from 'supertest';
import { AppThrottlerGuard } from '@/common/app-throttler.guard';
import { PrismaService } from '@/prisma/prisma.service';
import { bootAuditApp, makeUser } from './audit-e2e-helpers';

/** Feature 006, user story 4: changing what visitors see takes the Publish tick (quickstart Q4). */
const ar = (text: string) => ({ ar: text, en: `${text} (en)` });
const image = { url: '/uploads/x.png', width: 10, height: 10, alt: ar('صورة') };

describe('Publish rule (E2E, real database)', () => {
    let app: INestApplication;
    let prisma: PrismaService;
    let jwt: JwtService;
    type Person = Awaited<ReturnType<typeof makeUser>>;
    let editor: Person;
    let publisher: Person;
    let departmentId: string;
    let seq = 0;
    const tag = () => `${Date.now().toString(36)}-${++seq}`;

    const send = (who: Person, verb: 'post' | 'put' | 'patch' | 'delete' | 'get', path: string, body?: object) => {
        const call = request(app.getHttpServer())[verb](path).set('Authorization', who.token);
        return body ? call.send(body) : call;
    };

    beforeAll(async () => {
        jest.spyOn(AppThrottlerGuard.prototype, 'canActivate').mockResolvedValue(true);
        ({ app, prisma, jwt } = await bootAuditApp());
        publisher = await makeUser(prisma, jwt, Object.values(P), 'Publisher');
        // Everything except Publish, in every area.
        editor = await makeUser(prisma, jwt, Object.values(P).filter((p) => !p.endsWith('.publish')), 'Editor');
        departmentId = (await prisma.jobDepartment.create({ data: { name: ar('الأقسام'), slug: `pr-dept-${tag()}` } })).id;
    }, 60_000);
    afterAll(async () => {
        await app?.close();
        jest.restoreAllMocks();
    });

    interface Kind {
        type: string;
        path: string;
        body: (published: boolean) => object;
        /** The stored row, to prove a refused request changed nothing. */
        row: (id: string) => Promise<unknown>;
        idOf?: (body: any) => string;
    }
    /** Creates answer with the row itself or wrapped (`{ service }`, `{ job }`, …). */
    const first = (body: any): string => body.id ?? (Object.values(body)[0] as { id: string }).id;

    const kinds: Kind[] = [
        { type: 'service', path: '/api/admin/services', body: (isPublished) => ({ slug: `pr-svc-${tag()}`, title: ar('تدقيق'), summary: ar('ملخص'), isPublished }), row: (id) => prisma.service.findUnique({ where: { id }, include: { translations: true } }) },
        { type: 'sector', path: '/api/admin/sectors', body: (isPublished) => ({ slug: `pr-sec-${tag()}`, title: ar('قطاع'), summary: ar('ملخص'), serviceIds: [], isPublished }), row: (id) => prisma.sector.findUnique({ where: { id }, include: { translations: true } }) },
        { type: 'article', path: '/api/admin/news', body: (isPublished) => ({ slug: `pr-art-${tag()}`, title: ar('مقال'), excerpt: ar('مقتطف'), body: ar('نص'), isPublished }), row: (id) => prisma.news.findUnique({ where: { id }, include: { translations: true } }) },
        { type: 'job', path: '/api/admin/jobs', body: (isPublished) => ({ slug: `pr-job-${tag()}`, title: ar('محاسب'), employmentType: 'full_time', summary: ar('ملخص'), body: ar('وصف'), departmentId, isPublished }), row: (id) => prisma.job.findUnique({ where: { id }, include: { translations: true } }) },
        { type: 'office', path: '/api/admin/offices', body: (isPublished) => ({ city: ar('الرياض'), address: ar('العنوان'), isPublished }), row: (id) => prisma.office.findUnique({ where: { id } }) },
        { type: 'testimonial', path: '/api/admin/testimonials', body: (isPublished) => ({ quote: ar('رائع'), name: ar('عميل'), role: ar('مدير'), rating: 5, isPublished }), row: (id) => prisma.testimonial.findUnique({ where: { id } }) },
        { type: 'client logo', path: '/api/admin/client-logos', body: (isPublished) => ({ name: `Client ${tag()}`, logo: image, isPublished }), row: (id) => prisma.clientLogo.findUnique({ where: { id } }) },
        { type: 'credential', path: '/api/admin/credentials', body: (isPublished) => ({ name: ar('اعتماد'), logo: image, isPublished }), row: (id) => prisma.credential.findUnique({ where: { id } }) },
        { type: 'question', path: '/api/admin/faqs', body: (isPublished) => ({ question: ar('سؤال'), answer: ar('جواب'), scope: 'global', isPublished }), row: (id) => prisma.faqItem.findUnique({ where: { id } }) },
    ];

    const create = async (who: Person, kind: Kind, published: boolean) =>
        first((await send(who, 'post', kind.path, kind.body(published)).expect(201)).body);

    it.each(kinds)('$type: without Publish, drafts can be written, changed and removed', async (kind) => {
        const id = await create(editor, kind, false);
        await send(editor, 'put', `${kind.path}/${id}`, kind.body(false)).expect(200);
        await send(editor, 'delete', `${kind.path}/${id}`).expect(200);
    });

    it.each(kinds)('$type: without Publish, nothing on the website can be added, changed or removed', async (kind) => {
        await send(editor, 'post', kind.path, kind.body(true)).expect(403);

        const draft = await create(editor, kind, false);
        const beforePublishing = await kind.row(draft);
        await send(editor, 'put', `${kind.path}/${draft}`, kind.body(true)).expect(403);
        expect(await kind.row(draft)).toEqual(beforePublishing);

        const live = await create(publisher, kind, true);
        const stored = await kind.row(live);
        await send(editor, 'put', `${kind.path}/${live}`, kind.body(true)).expect(403);
        await send(editor, 'put', `${kind.path}/${live}`, kind.body(false)).expect(403);
        await send(editor, 'delete', `${kind.path}/${live}`).expect(403);
        expect(await kind.row(live)).toEqual(stored);

        await send(publisher, 'put', `${kind.path}/${live}`, kind.body(true)).expect(200);
        await send(publisher, 'delete', `${kind.path}/${live}`).expect(200);
    });

    const undraftable = [
        { type: 'author', path: '/api/admin/authors', body: () => ({ name: ar(`كاتب ${tag()}`), role: ar('محرر') }) },
        { type: 'article category', path: '/api/admin/article-categories', body: () => ({ name: ar(`تصنيف ${tag()}`), slug: `pr-cat-${tag()}` }) },
        { type: 'department', path: '/api/admin/job-departments', body: () => ({ name: ar(`قسم ${tag()}`), slug: `pr-dep-${tag()}` }) },
    ];

    it.each(undraftable)('$type: can be added without Publish, but changing or removing one needs it', async (kind) => {
        const id = first((await send(editor, 'post', kind.path, kind.body()).expect(201)).body);
        await send(editor, 'put', `${kind.path}/${id}`, kind.body()).expect(403);
        await send(editor, 'delete', `${kind.path}/${id}`).expect(403);
        await send(publisher, 'put', `${kind.path}/${id}`, kind.body()).expect(200);
        await send(publisher, 'delete', `${kind.path}/${id}`).expect(200);
    });

    it('refuses the publish switches and every reorder', async () => {
        for (const [path, key] of [['/api/admin/services', 'services'], ['/api/admin/sectors', 'sectors'], ['/api/admin/news', 'news'], ['/api/admin/jobs', 'jobs']]) {
            const kind = kinds.find((k) => k.path === path)!;
            const id = await create(editor, kind, false);
            await send(editor, 'put', `${path}/${id}/publish`, { isPublished: true }).expect(403);
            // Articles have no manual order.
            if (key !== 'news') await send(editor, 'put', `${path}/reorder`, { items: [{ id, order: 1 }] }).expect(403);
            expect({ key, row: await kind.row(id) }).toMatchObject({ key, row: { isPublished: false } });
        }
        for (const path of ['offices', 'testimonials', 'client-logos', 'credentials', 'faqs']) {
            await send(editor, 'put', `/api/admin/${path}/reorder`, { items: [] }).expect(403);
        }
    });

    it('refuses to save page content, but still previews it', async () => {
        const hero = await prisma.section.findUnique({ where: { type: 'home-hero' } });
        await send(editor, 'put', '/api/admin/sections/home-hero', { slides: [] }).expect(403);
        await send(editor, 'put', '/api/admin/sections/page-home', {}).expect(403);
        expect(await prisma.section.findUnique({ where: { type: 'home-hero' } })).toEqual(hero);
        await send(editor, 'post', '/api/preview/token', { kind: 'page', key: 'home' }).expect(201);
        const draft = await send(editor, 'post', '/api/admin/preview-drafts', { sectionType: 'home-hero', data: hero?.data ?? { slides: [] } });
        expect(draft.status).not.toBe(403);
    });
});
