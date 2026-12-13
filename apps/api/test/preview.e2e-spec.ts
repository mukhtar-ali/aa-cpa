import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '@/app.module';
import { PrismaService } from '@/prisma/prisma.service';
import { PreviewService } from '@/preview/preview.service';
import { JwtAuthGuard } from '@/auth/guards/jwt-auth.guard';
import { PermissionsGuard } from '@/auth/guards/permissions.guard';
import { PermissionEnum } from '@repo/shared';

describe('Preview Token & Draft Access (E2E)', () => {
    let app: INestApplication;
    let previewService: PreviewService;
    let currentUserPermissions: string[] = [];

    const draftService = {
        id: 'srv-draft',
        slug: 'draft-audit',
        isPublished: false,
        isDeleted: false,
        methodology: [],
        deliverables: [],
        sectors: [],
        faqs: [],
        translations: [
            {
                language: 'ar',
                title: 'خدمة مسودة',
                summary: 'ملخص المسودة',
            },
        ],
    };

    // A draft article and a draft job: found only when the query does not ask for published rows.
    const draftRow = (slug: string, row: object) =>
        jest.fn().mockImplementation(({ where }: any) =>
            Promise.resolve(where.slug === slug && where.isPublished === undefined ? row : null),
        );
    const dates = { createdAt: new Date('2026-12-01'), updatedAt: new Date('2026-12-01') };
    const draftArticle = { id: 'news-draft', slug: 'draft-article', isPublished: false, isDeleted: false, categoryId: 'c1', tags: [], sectors: [], services: [], translations: [{ language: 'ar', title: 'مقال مسودة', excerpt: '', body: '' }], ...dates };
    const draftJob = { id: 'job-draft', slug: 'draft-job', isPublished: false, isDeleted: false, departmentId: 'd1', responsibilities: [], requirements: [], benefits: [], translations: [{ language: 'ar', title: 'وظيفة مسودة', summary: '', body: '' }], ...dates };

    // Sectors: one published and two drafts. The mock honours the published filter, the slug and the OR of the page query.
    const sectorRow = (slug: string, isPublished: boolean, title: string) => ({ id: `sec-${slug}`, slug, isPublished, isDeleted: false, order: 0, services: [], translations: [{ language: 'ar', title, summary: '' }], _count: { articles: 0 }, ...dates });
    const sectorRows = [
        sectorRow('open-sector', true, 'قطاع منشور'),
        sectorRow('draft-sector', false, 'قطاع مسودة'),
        sectorRow('other-draft', false, 'قطاع مسودة آخر'),
    ];
    const matches = (row: any, where: any): boolean =>
        where.OR && where.slug === undefined && where.isDeleted === undefined
            ? where.OR.some((clause: any) => matches(row, clause))
            : (where.slug === undefined || row.slug === where.slug) && (where.isPublished === undefined || row.isPublished === where.isPublished);

    const mockPrisma = {
        sector: {
            findFirst: jest.fn().mockImplementation(({ where }: any) => Promise.resolve(sectorRows.find((r) => matches(r, where)) ?? null)),
            findMany: jest.fn().mockImplementation(({ where }: any) => Promise.resolve(sectorRows.filter((r) => matches(r, where)))),
        },
        clientLogo: { findMany: jest.fn().mockResolvedValue([]) },
        testimonial: { findMany: jest.fn().mockResolvedValue([]) },
        news: { findFirst: draftRow('draft-article', draftArticle), findMany: jest.fn().mockResolvedValue([]) },
        job: { findFirst: draftRow('draft-job', draftJob), findMany: jest.fn().mockResolvedValue([]) },
        service: {
            findFirst: jest.fn().mockImplementation(({ where }: any) => {
                if (where.slug === 'draft-audit') {
                    if (where.isPublished === true) {
                        return Promise.resolve(null);
                    }
                    return Promise.resolve(draftService);
                }
                return Promise.resolve(null);
            }),
        },
        redirect: {
            findUnique: jest.fn().mockResolvedValue(null),
            findFirst: jest.fn().mockResolvedValue(null),
        },
        section: {
            findUnique: jest.fn().mockResolvedValue(null),
        },
    };

    beforeAll(async () => {
        const moduleFixture: TestingModule = await Test.createTestingModule({
            imports: [AppModule],
        })
            .overrideProvider(PrismaService)
            .useValue(mockPrisma)
            .overrideGuard(JwtAuthGuard)
            .useValue({
                canActivate: (ctx: any) => {
                    const req = ctx.switchToHttp().getRequest();
                    req.user = { id: 'admin-1', permissions: currentUserPermissions };
                    return true;
                },
            })
            .compile();

        app = moduleFixture.createNestApplication();
        previewService = moduleFixture.get(PreviewService);
        await app.init();
    });

    afterAll(async () => {
        if (app) {
            await app.close();
        }
    });

    it('POST /api/preview/token refuses without the right to edit that content', async () => {
        currentUserPermissions = [];
        await request(app.getHttpServer())
            .post('/api/preview/token')
            .send({ kind: 'service', key: 'draft-audit' })
            .expect(403);
    });

    it('POST /api/preview/token issues token to someone who may edit that content', async () => {
        currentUserPermissions = [PermissionEnum.AdminPortalServicesUpdate];
        const res = await request(app.getHttpServer())
            .post('/api/preview/token')
            .send({ kind: 'service', key: 'draft-audit' })
            .expect(201);

        expect(res.body.token).toBeDefined();
        expect(res.body.url).toContain('draft-audit');
    });

    it('GET /api/services/draft-audit with valid token returns draft and Cache-Control: no-store', async () => {
        const { token } = previewService.issueToken({ kind: 'service', key: 'draft-audit' });
        const res = await request(app.getHttpServer())
            .get('/api/services/draft-audit')
            .set('X-Preview-Token', token)
            .expect(200);

        expect(res.headers['cache-control']).toBe('no-store');
        expect(res.body.slug).toBe('draft-audit');
    });

    it('GET /api/services/draft-audit with expired or forged token is treated as anonymous (404 + public cache header)', async () => {
        const { token: expired } = previewService.issueToken(
            { kind: 'service', key: 'draft-audit' },
            -10,
        );
        const res = await request(app.getHttpServer())
            .get('/api/services/draft-audit')
            .set('X-Preview-Token', expired)
            .expect(404);

        expect(res.headers['cache-control']).toContain('public, s-maxage=300');
    });

    it('GET /api/services/draft-audit with token for different scope is treated as anonymous', async () => {
        const { token: wrongScope } = previewService.issueToken({
            kind: 'service',
            key: 'other-service',
        });
        const res = await request(app.getHttpServer())
            .get('/api/services/draft-audit')
            .set('X-Preview-Token', wrongScope)
            .expect(404);

        expect(res.headers['cache-control']).toContain('public, s-maxage=300');
    });

    // ADM-15: the website sends the token in the X-Preview-Token header; the article and job routes ignored it.
    it.each([
        ['article', 'draft-article', '/api/news/web/draft-article', 'مقال مسودة'],
        ['article', 'draft-article', '/api/articles/draft-article', 'مقال مسودة'],
        ['job', 'draft-job', '/api/jobs/draft-job', 'وظيفة مسودة'],
        ['job', 'draft-job', '/api/jobs/web/draft-job', 'وظيفة مسودة'],
    ] as const)('shows a draft %s to its own preview token only: %s %s', async (kind, key, path, title) => {
        await request(app.getHttpServer()).get(path).expect(404);

        const { token: other } = previewService.issueToken({ kind, key: 'something-else' });
        await request(app.getHttpServer()).get(path).set('X-Preview-Token', other).expect(404);

        const { token } = previewService.issueToken({ kind, key });
        const res = await request(app.getHttpServer()).get(path).set('X-Preview-Token', token).expect(200);
        expect(res.headers['cache-control']).toBe('no-store');
        expect(res.body.title).toBe(title);
    });

    describe('draft sectors', () => {
        const get = (path: string, token?: string) => {
            const call = request(app.getHttpServer()).get(path);
            return token ? call.set('X-Preview-Token', token) : call;
        };
        const sectorToken = (key: string, seconds?: number) => previewService.issueToken({ kind: 'sector', key }, seconds).token;
        const listed = (body: any) => (body.items ?? body).map((s: any) => s.slug);

        it('are hidden from the public sectors page, list and sector address', async () => {
            const page = await get('/api/pages/sectors').expect(200);
            expect(listed(page.body)).toEqual(['open-sector']);
            const list = await get('/api/sectors').expect(200);
            expect(listed(list.body)).toEqual(['open-sector']);
            await get('/api/sectors/draft-sector').expect(404);
        });

        it('show on the sectors page and their own address with their preview token, not cached', async () => {
            const token = sectorToken('draft-sector');
            const page = await get('/api/pages/sectors', token).expect(200);
            expect(page.headers['cache-control']).toBe('no-store');
            // Only the previewed draft is added; the other draft stays hidden.
            expect(listed(page.body)).toEqual(['open-sector', 'draft-sector']);
            const detail = await get('/api/sectors/draft-sector', token).expect(200);
            expect(detail.body.slug).toBe('draft-sector');
        });

        it('stay out of the public list even with a preview token', async () => {
            const list = await get('/api/sectors', sectorToken('draft-sector')).expect(200);
            expect(listed(list.body)).toEqual(['open-sector']);
        });

        it("are not revealed by another sector's token", async () => {
            const token = sectorToken('other-draft');
            const page = await get('/api/pages/sectors', token).expect(200);
            expect(listed(page.body)).not.toContain('draft-sector');
            await get('/api/sectors/draft-sector', token).expect(404);
        });

        it.each([
            ['an expired token', () => sectorToken('draft-sector', -10)],
            ['a forged token', () => `${sectorToken('draft-sector').slice(0, -4)}AAAA`],
            ['a token for an article with the same name', () => previewService.issueToken({ kind: 'article', key: 'draft-sector' }).token],
        ])('are treated as anonymous with %s', async (_label, make) => {
            const token = make();
            const page = await get('/api/pages/sectors', token).expect(200);
            expect(listed(page.body)).toEqual(['open-sector']);
            expect(page.headers['cache-control']).toContain('public, s-maxage=300');
            await get('/api/sectors/draft-sector', token).expect(404);
        });
    });
});
