import { INestApplication, RequestMethod } from '@nestjs/common';
import { DiscoveryService, MetadataScanner, DiscoveryModule } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { ALL_PERMISSIONS, CONTENT_EDIT_PERMISSIONS, PermissionEnum as P } from '@repo/shared';
import request from 'supertest';
import { AppModule } from '@/app.module';
import { AppThrottlerGuard } from '@/common/app-throttler.guard';
import { PrismaService } from '@/prisma/prisma.service';
import { assertTestDatabase, makeUser } from './audit-e2e-helpers';

/**
 * Feature 006, SC-003: every protected route, with the permission it needs. Each is called by someone who holds only
 * that (not refused) and by someone who holds everything else (refused). The table is the contract, so a new or
 * remapped route fails here until it is written down.
 */
type Verb = 'get' | 'post' | 'put' | 'patch' | 'delete';
type Need = P | P[] | { anyOf: P[] };
const ROUTES: [Verb, string, Need][] = [];
const route = (verb: Verb, path: string, need: Need) => ROUTES.push([verb, path, need]);

/** The list/read/create/update/delete routes most collections share. */
function collection(path: string, idName: string, view: P, create: P, update: P, remove: P) {
    route('get', path, view);
    route('get', `${path}/:${idName}`, view);
    route('post', path, create);
    route('put', `${path}/:${idName}`, update);
    route('delete', `${path}/:${idName}`, remove);
}

collection('/api/admin/services', 'id', P.AdminPortalServicesView, P.AdminPortalServicesCreate, P.AdminPortalServicesUpdate, P.AdminPortalServicesDelete);
route('get', '/api/admin/system/settings', P.AdminPortalSystemControl);
route('put', '/api/admin/system/maintenance', P.AdminPortalSystemControl);
route('post', '/api/admin/system/refresh', P.AdminPortalSystemControl);
route('get', '/api/admin/system/follow-up-templates', { anyOf: [P.AdminPortalLeadsView, P.AdminPortalNotificationSettingsView] });
route('put', '/api/admin/system/follow-up-templates', P.AdminPortalNotificationSettingsUpdate);
route('put', '/api/admin/services/reorder', [P.AdminPortalServicesUpdate, P.AdminPortalServicesPublish]);
route('put', '/api/admin/services/:id/publish', P.AdminPortalServicesPublish);
route('patch', '/api/admin/services/:id/publish', P.AdminPortalServicesPublish);

collection('/api/admin/sectors', 'id', P.AdminPortalSectorsView, P.AdminPortalSectorsCreate, P.AdminPortalSectorsUpdate, P.AdminPortalSectorsDelete);
route('put', '/api/admin/sectors/reorder', [P.AdminPortalSectorsUpdate, P.AdminPortalSectorsPublish]);
route('put', '/api/admin/sectors/:id/publish', P.AdminPortalSectorsPublish);

for (const base of ['/api/admin/news', '/api/news']) {
    collection(base, 'newsId', P.AdminPortalNewsView, P.AdminPortalNewsCreate, P.AdminPortalNewsUpdate, P.AdminPortalNewsDelete);
    route('put', `${base}/:newsId/publish`, P.AdminPortalNewsPublish);
}
collection('/api/admin/authors', 'id', P.AdminPortalNewsView, P.AdminPortalNewsCreate, P.AdminPortalNewsUpdate, P.AdminPortalNewsDelete);
collection('/api/admin/article-categories', 'id', P.AdminPortalNewsView, P.AdminPortalNewsCreate, P.AdminPortalNewsUpdate, P.AdminPortalNewsDelete);

for (const base of ['/api/admin/jobs', '/api/jobs']) {
    collection(base, 'jobId', P.AdminPortalCareersView, P.AdminPortalCareersCreate, P.AdminPortalCareersUpdate, P.AdminPortalCareersDelete);
}
route('put', '/api/admin/jobs/reorder', [P.AdminPortalCareersUpdate, P.AdminPortalCareersPublish]);
route('put', '/api/admin/jobs/:jobId/publish', P.AdminPortalCareersPublish);
collection('/api/admin/job-departments', 'id', P.AdminPortalCareersView, P.AdminPortalCareersCreate, P.AdminPortalCareersUpdate, P.AdminPortalCareersDelete);
route('get', '/api/careers-page/settings', P.AdminPortalCareersView);
route('put', '/api/careers-page/settings', [P.AdminPortalCareersUpdate, P.AdminPortalCareersPublish]);

const APPLY_VIEW = P.AdminPortalApplicationsView;
route('get', '/api/admin/applications', APPLY_VIEW);
route('get', '/api/admin/applications/:id', APPLY_VIEW);
route('get', '/api/admin/applications/:id/resume', APPLY_VIEW);
route('get', '/api/admin/applications/export.csv', P.AdminPortalApplicationsExport);
route('post', '/api/admin/applications/bulk', P.AdminPortalApplicationsUpdate);
route('patch', '/api/admin/applications/:id', P.AdminPortalApplicationsUpdate);
route('post', '/api/admin/applications/:id/notes', P.AdminPortalApplicationsUpdate);
route('get', '/api/job-applications', APPLY_VIEW);
route('get', '/api/job-applications/:id', APPLY_VIEW);
route('get', '/api/job-applications/job/:jobId', APPLY_VIEW);
route('put', '/api/job-applications/:id/status', P.AdminPortalApplicationsUpdate);
route('delete', '/api/job-applications/:id', P.AdminPortalApplicationsErase);

route('get', '/api/admin/leads', P.AdminPortalLeadsView);
route('get', '/api/admin/leads/:id', P.AdminPortalLeadsView);
route('get', '/api/admin/leads/export.csv', P.AdminPortalLeadsExport);
route('patch', '/api/admin/leads/:id', P.AdminPortalLeadsUpdate);
route('post', '/api/admin/leads/:id/notes', P.AdminPortalLeadsUpdate);
route('post', '/api/admin/leads/bulk', P.AdminPortalLeadsUpdate);
route('get', '/api/admin/leads/:id/activity', P.AdminPortalLeadsView);
route('post', '/api/admin/leads/:id/follow-up', P.AdminPortalLeadsUpdate);
route('get', '/api/dashboard/lead-stats', P.AdminPortalLeadsView);
route('post', '/api/admin/privacy/erase', [P.AdminPortalLeadsErase, P.AdminPortalApplicationsErase]);

for (const list of ['offices', 'testimonials', 'client-logos', 'credentials', 'faqs']) {
    collection(`/api/admin/${list}`, 'id', P.AdminPortalSiteContentView, P.AdminPortalSiteContentCreate, P.AdminPortalSiteContentUpdate, P.AdminPortalSiteContentDelete);
    route('put', `/api/admin/${list}/reorder`, [P.AdminPortalSiteContentUpdate, P.AdminPortalSiteContentPublish]);
}

for (const path of [
    '/api/about/hero', '/api/about/content', '/api/about/mission-vision', '/api/about/core-values', '/api/about/leadership',
    '/api/about/partners', '/api/contact/hero', '/api/contact/form', '/api/home/hero', '/api/home/showcase',
    '/api/home/about-teaser', '/api/page-hero/:page',
]) {
    route('get', path, P.AdminPortalPagesView);
    route('put', path, [P.AdminPortalPagesUpdate, P.AdminPortalPagesPublish]);
}
for (const path of ['/api/common/website-info', '/api/common/email-settings']) {
    route('get', path, P.AdminPortalSystemSettingsView);
    route('put', path, P.AdminPortalSystemSettingsUpdate);
}
route('post', '/api/common/email-settings/test', P.AdminPortalSystemSettingsUpdate);
for (const path of ['/api/common/seo-global', '/api/seo']) {
    route('get', path, P.AdminPortalPageSeoView);
    route('put', path, P.AdminPortalPageSeoUpdate);
}

route('get', '/api/admin/redirects', P.AdminPortalRedirectsView);
route('get', '/api/admin/redirects/:id', P.AdminPortalRedirectsView);
route('get', '/api/admin/redirects/export.csv', P.AdminPortalRedirectsView);
route('post', '/api/admin/redirects', P.AdminPortalRedirectsCreate);
route('post', '/api/admin/redirects/import', P.AdminPortalRedirectsCreate);
route('put', '/api/admin/redirects/:id', P.AdminPortalRedirectsUpdate);
route('delete', '/api/admin/redirects/:id', P.AdminPortalRedirectsDelete);

route('get', '/api/admin/outbox', P.AdminPortalEmailDeliveryView);
route('post', '/api/admin/outbox/:id/retry', P.AdminPortalEmailDeliveryUpdate);
route('get', '/api/admin/media', { anyOf: [P.AdminPortalMediaView, ...CONTENT_EDIT_PERMISSIONS] });
route('get', '/api/admin/media/:id', { anyOf: [P.AdminPortalMediaView, ...CONTENT_EDIT_PERMISSIONS] });
route('patch', '/api/admin/media/:id', P.AdminPortalMediaUpdate);
route('delete', '/api/admin/media/:id', P.AdminPortalMediaDelete);
route('get', '/api/admin/audit', P.AdminPortalAuditView);
route('get', '/api/admin/audit/:id', P.AdminPortalAuditView);
route('get', '/api/admin/audit/export.csv', P.AdminPortalAuditExport);
for (const path of ['overview', 'metrics', 'events', 'errors', 'errors/:id']) route('get', `/api/monitoring/${path}`, P.MonitoringView);

route('get', '/api/users/admin/list', P.AdminPortalUsersView);
route('post', '/api/users/admin/create', P.AdminPortalUsersCreate);
route('delete', '/api/users/admin/:id', P.AdminPortalUsersDelete);
route('post', '/api/users/admin/active/:id', P.AdminPortalUsersActivate);
route('put', '/api/admin/users/:id/role', P.AdminPortalUsersUpdate);

route('get', '/api/admin/roles', { anyOf: [P.AdminPortalRolesView, P.AdminPortalUsersCreate, P.AdminPortalUsersUpdate] });
route('get', '/api/admin/roles/:id', P.AdminPortalRolesView);
route('post', '/api/admin/roles', P.AdminPortalRolesCreate);
route('put', '/api/admin/roles/:id', P.AdminPortalRolesUpdate);
route('delete', '/api/admin/roles/:id', P.AdminPortalRolesDelete);

for (const kind of ['image', 'video', 'pdf']) route('post', `/api/upload/${kind}`, { anyOf: CONTENT_EDIT_PERMISSIONS });
route('post', '/api/preview/token', {
    anyOf: [P.AdminPortalPagesUpdate, P.AdminPortalServicesUpdate, P.AdminPortalSectorsUpdate, P.AdminPortalNewsUpdate, P.AdminPortalCareersUpdate],
});

// The public job list and job page are declared first on the same paths, so these two admin handlers are never reached.
const SHADOWED = ['GET /api/jobs', 'GET /api/jobs/:jobId'];

const key = (verb: string, path: string) => `${verb.toUpperCase()} ${path}`;

describe('Route permissions (E2E, real database)', () => {
    let app: INestApplication;
    let prisma: PrismaService;
    let jwt: JwtService;
    const tokens = new Map<string, string>();

    /** One user per permission set, shared between the routes that need the same. */
    async function tokenFor(permissions: P[]) {
        const id = [...permissions].sort().join();
        const existing = tokens.get(id);
        if (existing) return existing;
        const { token } = await makeUser(prisma, jwt, permissions, 'Route Tester');
        tokens.set(id, token);
        return token;
    }

    const call = async (verb: Verb, path: string, permissions: P[], body: object = {}) => {
        const sent = request(app.getHttpServer())[verb](path.replace(/:\w+/g, 'missing')).set('Authorization', await tokenFor(permissions));
        return (await (verb === 'get' ? sent : sent.send(body))).status;
    };

    beforeAll(async () => {
        jest.spyOn(AppThrottlerGuard.prototype, 'canActivate').mockResolvedValue(true);
        const ref = await Test.createTestingModule({ imports: [AppModule, DiscoveryModule] }).compile();
        app = ref.createNestApplication();
        await app.init();
        prisma = app.get(PrismaService);
        await assertTestDatabase(prisma);
        jwt = app.get(JwtService);
    }, 60_000);

    afterAll(async () => {
        await app?.close();
        jest.restoreAllMocks();
    });

    it('lists every route guarded by a permission', () => {
        const found = new Set<string>();
        const scanner = new MetadataScanner();
        for (const { instance, metatype } of app.get(DiscoveryService).getControllers()) {
            if (!instance || !metatype) continue;
            const proto = Object.getPrototypeOf(instance);
            for (const name of scanner.getAllMethodNames(proto)) {
                const handler = proto[name];
                const verb = Reflect.getMetadata('method', handler);
                const guarded = ['permissions', 'anyPermissions'].some(
                    (metadata) => Reflect.getMetadata(metadata, handler) ?? Reflect.getMetadata(metadata, metatype),
                );
                if (verb === undefined || !guarded) continue;
                for (const base of [Reflect.getMetadata('path', metatype)].flat()) {
                    for (const sub of [Reflect.getMetadata('path', handler)].flat()) {
                        found.add(key(RequestMethod[verb], `/${[base, sub].join('/').split('/').filter(Boolean).join('/')}`));
                    }
                }
            }
        }
        expect([...found].sort()).toEqual(ROUTES.map(([verb, path]) => key(verb, path)).sort());
    });

    const reachable = ROUTES.filter(([verb, path]) => !SHADOWED.includes(key(verb, path)));

    it.each(reachable.map(([verb, path, need]) => [key(verb, path), verb, path, need] as const))(
        '%s needs exactly its permission',
        async (_label, verb, path, need) => {
            const anyOf = typeof need === 'object' && !Array.isArray(need) ? need.anyOf : null;
            const allOf = anyOf ? [] : [need as P | P[]].flat();
            const enough = anyOf ? [anyOf[0]] : allOf;
            const without = ALL_PERMISSIONS.filter((p) => !(anyOf ?? allOf).includes(p));
            // A preview token is also checked against the kind asked for.
            const body = path === '/api/preview/token' ? { kind: 'page', key: 'home' } : {};

            expect(await call(verb, path, without, body)).toBe(403);
            // With all but one of several required permissions it is still refused.
            if (allOf.length > 1) expect(await call(verb, path, [allOf[0]], body)).toBe(403);
            const allowed = await call(verb, path, enough, body);
            expect([401, 403, 429]).not.toContain(allowed);
        },
        30_000,
    );

    it.each([
        ['page', P.AdminPortalPagesUpdate],
        ['service', P.AdminPortalServicesUpdate],
        ['sector', P.AdminPortalSectorsUpdate],
        ['article', P.AdminPortalNewsUpdate],
        ['job', P.AdminPortalCareersUpdate],
    ])('issues a %s preview only to someone who may edit that kind', async (kind, permission) => {
        const body = { kind, key: 'home' };
        expect(await call('post', '/api/preview/token', [permission], body)).toBe(201);
        const others = permission === P.AdminPortalPagesUpdate ? P.AdminPortalServicesUpdate : P.AdminPortalPagesUpdate;
        expect(await call('post', '/api/preview/token', [others], body)).toBe(403);
    });

    it.each([
        ['estimator-config', P.AdminPortalEstimatorView, P.AdminPortalEstimatorUpdate],
        ['notification-settings', P.AdminPortalNotificationSettingsView, P.AdminPortalNotificationSettingsUpdate],
        ['spam-settings', P.AdminPortalNotificationSettingsView, P.AdminPortalNotificationSettingsUpdate],
        ['site-chrome', P.AdminPortalPagesView, P.AdminPortalPagesUpdate],
        ['page-home', P.AdminPortalPagesView, P.AdminPortalPagesUpdate],
    ])('section %s is read with View and saved with Edit (page content also with Publish)', async (type, view, update) => {
        const path = `/api/admin/sections/${type}`;
        const save = view === P.AdminPortalPagesView ? [update, P.AdminPortalPagesPublish] : [update];
        const without = ALL_PERMISSIONS.filter((p) => p !== view && p !== update);
        expect(await call('get', path, without)).toBe(403);
        expect(await call('get', path, [view])).not.toBe(403);
        expect(await call('put', path, [view])).toBe(403);
        if (save.length > 1) expect(await call('put', path, [update])).toBe(403);
        expect(await call('put', path, save)).not.toBe(403);
    });
});
