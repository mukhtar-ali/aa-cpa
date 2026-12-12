import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import request from 'supertest';
import { PermissionEnum } from '@repo/shared';
import { PrismaService } from '@/prisma/prisma.service';
import { bootAuditApp, makeUser } from './audit-e2e-helpers';

/**
 * Feature 005 T042 (Story 2, FR-007..FR-010): the seven reorder endpoints on the real test database. Other specs write
 * to the same tables in parallel, so only rows made here are moved, and a save that meets someone else's change (409)
 * is retried with the fresh order, which is exactly what the admin does.
 */
const json = (text: string) => ({ ar: text, en: `${text} (en)` });
const image = { url: '/uploads/x.png', width: 10, height: 10, alt: json('صورة') };
const tag = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

type Collection = {
    path: string;
    delegate: string;
    targetType: string;
    permissions: PermissionEnum[];
    revalidates: string;
    make: (prisma: PrismaService, order: number, isPublished: boolean, scope: Record<string, unknown>) => Promise<{ id: string }>;
};

const COLLECTIONS: Collection[] = [
    {
        path: 'services', delegate: 'service', targetType: 'service', permissions: [PermissionEnum.AdminPortalServicesUpdate, PermissionEnum.AdminPortalServicesPublish], revalidates: 'services',
        make: (prisma, order, isPublished) => prisma.service.create({ data: { slug: `reorder-${tag()}`, order, isPublished } }),
    },
    {
        path: 'sectors', delegate: 'sector', targetType: 'sector', permissions: [PermissionEnum.AdminPortalSectorsUpdate, PermissionEnum.AdminPortalSectorsPublish], revalidates: 'sectors',
        make: (prisma, order, isPublished) => prisma.sector.create({ data: { slug: `reorder-${tag()}`, order, isPublished } }),
    },
    {
        path: 'offices', delegate: 'office', targetType: 'office', permissions: [PermissionEnum.AdminPortalSiteContentUpdate, PermissionEnum.AdminPortalSiteContentPublish], revalidates: 'chrome',
        make: (prisma, order, isPublished) => prisma.office.create({ data: { city: json('الرياض'), address: json('شارع'), order, isPublished } }),
    },
    {
        path: 'testimonials', delegate: 'testimonial', targetType: 'testimonial', permissions: [PermissionEnum.AdminPortalSiteContentUpdate, PermissionEnum.AdminPortalSiteContentPublish], revalidates: 'chrome',
        make: (prisma, order, isPublished) =>
            prisma.testimonial.create({ data: { quote: json('رأي'), name: json('عميل'), role: json('مدير'), order, isPublished } }),
    },
    {
        path: 'client-logos', delegate: 'clientLogo', targetType: 'client_logo', permissions: [PermissionEnum.AdminPortalSiteContentUpdate, PermissionEnum.AdminPortalSiteContentPublish], revalidates: 'chrome',
        make: (prisma, order, isPublished, scope) => prisma.clientLogo.create({ data: { name: `Logo ${tag()}`, logo: image, order, isPublished, ...scope } }),
    },
    {
        path: 'credentials', delegate: 'credential', targetType: 'credential', permissions: [PermissionEnum.AdminPortalSiteContentUpdate, PermissionEnum.AdminPortalSiteContentPublish], revalidates: 'chrome',
        make: (prisma, order, isPublished) => prisma.credential.create({ data: { name: json('اعتماد'), logo: image, order, isPublished } }),
    },
    {
        path: 'faqs', delegate: 'faqItem', targetType: 'faq', permissions: [PermissionEnum.AdminPortalSiteContentUpdate, PermissionEnum.AdminPortalSiteContentPublish], revalidates: 'chrome',
        make: (prisma, order, isPublished, scope) =>
            prisma.faqItem.create({ data: { question: json('سؤال'), answer: json('جواب'), order, isPublished, ...scope } }),
    },
];

describe('Reorder every ordered collection (E2E, real database)', () => {
    let app: INestApplication;
    let prisma: PrismaService;
    let jwt: JwtService;

    beforeAll(async () => {
        ({ app, prisma, jwt } = await bootAuditApp());
    });
    afterAll(async () => {
        if (app) await app.close();
    });

    const delegate = (name: string) => (prisma as unknown as Record<string, any>)[name];

    describe.each(COLLECTIONS)('/api/admin/$path/reorder', (collection) => {
        let editor: Awaited<ReturnType<typeof makeUser>>;
        let scope: Record<string, unknown> = {};

        beforeAll(async () => {
            editor = await makeUser(prisma, jwt, collection.permissions, `Reorder ${collection.path}`);
            // FAQs are ordered per page: give this spec a page (a service's questions) of its own.
            if (collection.path === 'faqs') {
                const service = await prisma.service.create({ data: { slug: `faq-scope-${tag()}` } });
                scope = { scope: 'service', serviceId: service.id };
            }
            // Logos are ordered per row of the strip: a row number nobody else uses.
            if (collection.path === 'client-logos') scope = { row: 1000 + Math.floor(Math.random() * 1_000_000) };
        });

        /** The saved order, as the admin loads it (published and unpublished, not deleted). */
        const currentIds = async (): Promise<string[]> =>
            (
                await delegate(collection.delegate).findMany({
                    where: { isDeleted: false, ...scope },
                    orderBy: [{ order: 'asc' }, { id: 'asc' }],
                    select: { id: true },
                })
            ).map((row: { id: string }) => row.id);

        const put = (body: unknown, token = editor.token) =>
            request(app.getHttpServer()).put(`/api/admin/${collection.path}/reorder`).set('Authorization', token).send(body);

        it('saves the order, keeps an unpublished item where it was put, records content.reorder and queues a refresh', async () => {
            const published = await collection.make(prisma, 900_001, true, scope);
            const draft = await collection.make(prisma, 900_002, false, scope);
            const startedAt = new Date(Date.now() - 1000);

            let res: Awaited<ReturnType<typeof put>> | undefined;
            for (let attempt = 0; attempt < 5; attempt += 1) {
                res = await put({ items: [{ id: draft.id, order: 900_001 }, { id: published.id, order: 900_002 }], expected: await currentIds() });
                if (res.status !== 409) break;
            }
            expect(res?.status).toBe(200);

            const rows = await delegate(collection.delegate).findMany({ where: { id: { in: [published.id, draft.id] } }, select: { id: true, order: true, isPublished: true } });
            const byId = Object.fromEntries(rows.map((row: { id: string }) => [row.id, row]));
            expect(byId[draft.id]).toMatchObject({ order: 900_001, isPublished: false });
            expect(byId[published.id]).toMatchObject({ order: 900_002, isPublished: true });

            const events = await prisma.auditEvent.findMany({ where: { actorId: editor.id, action: 'content.reorder' } });
            expect(events).toHaveLength(1);
            expect(events[0]).toMatchObject({ targetType: collection.targetType, targetId: null, meta: { count: 2 } });

            const refreshes = await prisma.emailOutbox.findMany({ where: { kind: 'revalidate', createdAt: { gte: startedAt } }, select: { payload: true } });
            expect(refreshes.some((row) => ((row.payload as { tags?: string[] })?.tags ?? []).includes(collection.revalidates))).toBe(true);
        });

        it('refuses a stale order with 409 and the current ids, and changes nothing', async () => {
            const a = await collection.make(prisma, 900_010, true, scope);
            const b = await collection.make(prisma, 900_011, true, scope);
            const saved = await currentIds();
            const stale = [...saved].reverse();
            const events = await prisma.auditEvent.count({ where: { actorId: editor.id } });

            const res = await put({ items: [{ id: a.id, order: 900_011 }, { id: b.id, order: 900_010 }], expected: stale });
            expect(res.status).toBe(409);
            expect(res.body.currentIds).toEqual(expect.arrayContaining([a.id, b.id]));
            const rows = await delegate(collection.delegate).findMany({ where: { id: { in: [a.id, b.id] } }, select: { id: true, order: true } });
            expect(Object.fromEntries(rows.map((row: { id: string; order: number }) => [row.id, row.order]))).toEqual({ [a.id]: 900_010, [b.id]: 900_011 });
            expect(await prisma.auditEvent.count({ where: { actorId: editor.id } })).toBe(events);
        });

        it('answers 400 for an invalid body', async () => {
            for (const body of [{}, { items: [] }, { items: [{ id: 'x', order: -1 }] }, { items: [{ id: 'x', order: 0 }, { id: 'x', order: 1 }] }]) {
                expect((await put(body)).status).toBe(400);
            }
        });

        it("answers 403 without the collection's update permission", async () => {
            const viewer = await makeUser(prisma, jwt, [], `No access ${collection.path}`);
            const item = await collection.make(prisma, 900_020, true, scope);
            expect((await put({ items: [{ id: item.id, order: 0 }] }, viewer.token)).status).toBe(403);
        });
    });

    it('refuses to order questions from different pages together', async () => {
        const editor = await makeUser(prisma, jwt, [PermissionEnum.AdminPortalSiteContentUpdate, PermissionEnum.AdminPortalSiteContentPublish], 'Reorder mixed faqs');
        const service = await prisma.service.create({ data: { slug: `faq-mixed-${tag()}` } });
        const onService = await prisma.faqItem.create({ data: { question: json('س'), answer: json('ج'), scope: 'service', serviceId: service.id } });
        const onContact = await prisma.faqItem.create({ data: { question: json('س'), answer: json('ج'), scope: 'contact' } });
        const res = await request(app.getHttpServer())
            .put('/api/admin/faqs/reorder')
            .set('Authorization', editor.token)
            .send({ items: [{ id: onService.id, order: 0 }, { id: onContact.id, order: 1 }] });
        expect(res.status).toBe(400);
    });

    it('refuses to order logos from different rows together', async () => {
        const editor = await makeUser(prisma, jwt, [PermissionEnum.AdminPortalSiteContentUpdate, PermissionEnum.AdminPortalSiteContentPublish], 'Reorder mixed logos');
        const first = await prisma.clientLogo.create({ data: { name: 'A', logo: image, row: 1 } });
        const second = await prisma.clientLogo.create({ data: { name: 'B', logo: image, row: 2 } });
        const res = await request(app.getHttpServer())
            .put('/api/admin/client-logos/reorder')
            .set('Authorization', editor.token)
            .send({ items: [{ id: first.id, order: 0 }, { id: second.id, order: 1 }] });
        expect(res.status).toBe(400);
    });
});
