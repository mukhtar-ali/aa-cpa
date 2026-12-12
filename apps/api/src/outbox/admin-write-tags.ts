/** Web cache tags (apps/web/src/lib/api/endpoints.ts) made stale by an admin write to `url`. */
const PAGES = ['home', 'about', 'services', 'sectors', 'articles', 'careers', 'contact'].map((key) => `page:${key}`);

const RULES: Array<[RegExp, string[]]> = [
    [/^\/api\/admin\/services\b/, ['services', 'sectors', 'chrome', ...PAGES]],
    [/^\/api\/admin\/sectors\b/, ['sectors', 'services', 'articles', 'page:home', 'page:sectors']],
    [/^\/api\/(admin\/)?(news|article-categories|authors)\b/, ['articles', 'page:home', 'page:articles', 'page:sectors']],
    [/^\/api\/(admin\/)?(jobs|job-departments)\b/, ['jobs', 'page:careers']],
    [/^\/api\/careers-page\b/, ['page:careers']],
    [/^\/api\/admin\/(offices|testimonials|client-logos|credentials|faqs)\b/, ['services', 'sectors', 'chrome', ...PAGES]],
    [/^\/api\/common\/(website-info|seo-global)\b/, ['chrome', 'seo']],
];

export function tagsForAdminWrite(url: string, body?: unknown): string[] {
    const path = url.split('?')[0] ?? '';

    // Restoring a version saves the section, so it refreshes the same pages.
    const section = /^\/api\/admin\/(?:sections\/([a-z0-9-]+)|revisions\/([a-z0-9-]+)\/[^/]+\/restore)$/.exec(path)?.slice(1).find(Boolean);
    if (section) {
        // The chrome payload carries the site key of the forms' human check.
        if (section === 'site-chrome' || section === 'spam-settings') return ['chrome'];
        if (section === 'estimator-config') return ['estimator', 'services', ...PAGES];
        if (section.startsWith('page-')) return [`page:${section.slice('page-'.length)}`];
        // The cards under every service page are read with the services listing.
        if (section === 'service-shared') return ['page:services'];
        if (section.startsWith('legal-')) return [`page:${section}`];
        return [];
    }

    if (/^\/api\/seo$/.test(path)) {
        const key = (body as { pageKey?: unknown } | undefined)?.pageKey;
        if (typeof key !== 'string' || !/^[a-z0-9-]+$/.test(key)) return [];
        return [`page:${key === 'news' ? 'articles' : key}`];
    }

    // Applications are private records: nothing on the public site changes when one is handled.
    if (/\/applications?\b|\/job-applications\b/.test(path)) return [];

    return RULES.find(([pattern]) => pattern.test(path))?.[1] ?? [];
}
