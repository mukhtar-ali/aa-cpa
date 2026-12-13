import { customEnv } from '@/config/custom-env';
import { PreviewService } from './preview.service';

describe('PreviewService', () => {
    let service: PreviewService;

    beforeEach(() => {
        service = new PreviewService();
    });

    it('issues a valid token and verifies it with matching scope', () => {
        const { token, url } = service.issueToken({ kind: 'service', key: 'external-audit' });
        expect(typeof token).toBe('string');
        expect(url).toContain('/api/preview?token=');
        expect(url).toContain('kind=service');
        expect(url).toContain('key=external-audit');

        const verified = service.verifyToken(token, { kind: 'service', key: 'external-audit' });
        expect(verified).toMatchObject({
            kind: 'service',
            key: 'external-audit',
        });
    });

    it('returns null for forged token (treated as anonymous)', () => {
        const { token } = service.issueToken({ kind: 'service', key: 'external-audit' });
        const forged = token.slice(0, -4) + 'xxxx';
        expect(service.verifyToken(forged)).toBeNull();
    });

    it('returns null for expired token (treated as anonymous)', () => {
        const { token } = service.issueToken({ kind: 'service', key: 'external-audit' }, -10);
        expect(service.verifyToken(token)).toBeNull();
    });

    it('enforces token scope: rejects when kind or key mismatches', () => {
        const { token } = service.issueToken({ kind: 'service', key: 'external-audit' });
        expect(service.verifyToken(token, { kind: 'article', key: 'external-audit' })).toBeNull();
        expect(service.verifyToken(token, { kind: 'service', key: 'zakat-tax' })).toBeNull();
    });

    describe('signing secret', () => {
        const env = customEnv as { PREVIEW_SECRET: string; JWT_SECRET: string };
        const saved = { preview: env.PREVIEW_SECRET, jwt: env.JWT_SECRET, node: process.env.NODE_ENV };
        afterEach(() => {
            env.PREVIEW_SECRET = saved.preview;
            env.JWT_SECRET = saved.jwt;
            (process.env as Record<string, string | undefined>).NODE_ENV = saved.node;
        });

        it('refuses to sign in production without PREVIEW_SECRET, even with a JWT_SECRET', () => {
            env.PREVIEW_SECRET = '';
            env.JWT_SECRET = 'a-jwt-secret-that-must-not-be-used';
            (process.env as Record<string, string | undefined>).NODE_ENV = 'production';
            expect(() => service.issueToken({ kind: 'page', key: 'home' })).toThrow('PREVIEW_SECRET');
        });

        it('does not sign with JWT_SECRET outside production', () => {
            env.PREVIEW_SECRET = '';
            env.JWT_SECRET = 'a-jwt-secret-that-must-not-be-used';
            const { token } = service.issueToken({ kind: 'page', key: 'home' });
            env.PREVIEW_SECRET = 'x'.repeat(32);
            expect(service.verifyToken(token)).toBeNull();
        });
    });
});
