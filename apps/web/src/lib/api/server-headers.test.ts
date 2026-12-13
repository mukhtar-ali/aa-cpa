import { afterEach, describe, expect, it, vi } from 'vitest';
import { apiGet, apiPost } from './client';
import { webServerHeaders } from './server-headers';

describe('web server headers', () => {
    afterEach(() => {
        vi.unstubAllEnvs();
        vi.unstubAllGlobals();
    });

    const sentHeaders = () => {
        const fetchMock = vi.fn(async (_url: string, _init: RequestInit) => new Response('{}', { status: 200 }));
        vi.stubGlobal('fetch', fetchMock);
        return () => fetchMock.mock.calls.at(-1)![1].headers as Record<string, string>;
    };

    it('adds nothing without a key', () => {
        vi.stubEnv('WEB_SERVER_API_KEY', '');
        expect(webServerHeaders('203.0.113.1')).toEqual({});
    });

    it('identifies page reads without naming a visitor', async () => {
        vi.stubEnv('WEB_SERVER_API_KEY', 'secret-key');
        const headers = sentHeaders();
        await apiGet('/api/pages/home', { lang: 'en' });
        expect(headers()['x-web-server-key']).toBe('secret-key');
        expect(headers()['x-visitor-ip']).toBeUndefined();
    });

    it('names the visitor on form posts', async () => {
        vi.stubEnv('WEB_SERVER_API_KEY', 'secret-key');
        const headers = sentHeaders();
        await apiPost('/api/contact', '{}', { lang: 'en', clientIp: '203.0.113.1', json: true });
        expect(headers()).toMatchObject({ 'x-web-server-key': 'secret-key', 'x-visitor-ip': '203.0.113.1' });
    });
});
