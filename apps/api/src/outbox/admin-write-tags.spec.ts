import { tagsForAdminWrite } from './admin-write-tags';

/** Same rule as the web app's `/api/revalidate` route. */
const WEB_TAG = /^[a-z]+(:[a-z0-9-]+)?$/;

describe('tagsForAdminWrite', () => {
    it.each([
        ['/api/admin/services/abc', 'services'],
        ['/api/admin/sectors', 'sectors'],
        ['/api/news/abc', 'articles'],
        ['/api/admin/authors', 'articles'],
        ['/api/jobs', 'jobs'],
        ['/api/admin/faqs/reorder', 'page:contact'],
        ['/api/admin/sections/site-chrome', 'chrome'],
        ['/api/admin/sections/page-home', 'page:home'],
        ['/api/admin/sections/legal-privacy', 'page:legal-privacy'],
        ['/api/admin/sections/estimator-config', 'estimator'],
        ['/api/common/seo-global', 'seo'],
    ])('%s marks %s stale', (url, tag) => {
        const tags = tagsForAdminWrite(url);
        expect(tags).toContain(tag);
        for (const t of tags) expect(t).toMatch(WEB_TAG);
    });

    it('refreshes the service pages when their shared cards are saved', () => {
        expect(tagsForAdminWrite('/api/admin/sections/service-shared')).toEqual(['page:services']);
    });

    it('maps a page SEO save to that page, with the old news key meaning articles', () => {
        expect(tagsForAdminWrite('/api/seo', { pageKey: 'news' })).toEqual(['page:articles']);
        expect(tagsForAdminWrite('/api/seo', { pageKey: 'Bad Key' })).toEqual([]);
    });

    it('refreshes the site chrome when the bot check changes, because the forms read its key there', () => {
        expect(tagsForAdminWrite('/api/admin/sections/spam-settings')).toEqual(['chrome']);
    });

    it.each(['/api/admin/applications/1', '/api/admin/leads/1', '/api/admin/sections/notification-settings', '/api/auth/login'])(
        'revalidates nothing for %s',
        (url) => expect(tagsForAdminWrite(url)).toEqual([]),
    );
});
