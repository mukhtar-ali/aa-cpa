import { ExecutionContext, HttpException, HttpStatus } from '@nestjs/common';
import { PublicFormGuard } from './public-form.guard';
import { PrismaService } from '@/prisma/prisma.service';
import { customEnv } from '@/config/custom-env';

describe('PublicFormGuard', () => {
    let guard: PublicFormGuard;
    let mockPrisma: any;

    beforeEach(() => {
        mockPrisma = {
            section: {
                findUnique: jest.fn().mockResolvedValue(null),
            },
        };
        guard = new PublicFormGuard(mockPrisma as PrismaService);
    });

    const createMockContext = (body: any): ExecutionContext => ({
        switchToHttp: () => ({
            getRequest: () => ({ body, ip: '127.0.0.1' }),
        }),
    } as unknown as ExecutionContext);

    it('allows valid submission when honeypot is empty and fill time is >= 3 seconds', async () => {
        const ctx = createMockContext({
            consent: true,
            website: '',
            startedAt: Date.now() - 4000,
        });

        const result = await guard.canActivate(ctx);
        expect(result).toBe(true);
    });

    it('short-circuits with 201 when honeypot website field is filled', async () => {
        const ctx = createMockContext({
            consent: true,
            website: 'https://spam-bot.com',
            startedAt: Date.now() - 4000,
        });

        await expect(guard.canActivate(ctx)).rejects.toThrow(HttpException);
        try {
            await guard.canActivate(ctx);
        } catch (err: any) {
            expect(err.getStatus()).toBe(HttpStatus.CREATED);
            expect(err.getResponse()).toEqual({ success: true });
        }
    });

    it('short-circuits with 201 when fill time is less than 3 seconds', async () => {
        const ctx = createMockContext({
            consent: true,
            website: '',
            startedAt: Date.now() - 1000, // 1 second
        });

        await expect(guard.canActivate(ctx)).rejects.toThrow(HttpException);
        try {
            await guard.canActivate(ctx);
        } catch (err: any) {
            expect(err.getStatus()).toBe(HttpStatus.CREATED);
            expect(err.getResponse()).toEqual({ success: true });
        }
    });

    it('short-circuits with 201 when startedAt is in the future', async () => {
        const ctx = createMockContext({
            consent: true,
            website: '',
            startedAt: Date.now() + 100000,
        });

        await expect(guard.canActivate(ctx)).rejects.toThrow(HttpException);
    });

    it('checks turnstile token when spam-settings enabled', async () => {
        customEnv.TURNSTILE_SECRET = 'secret-key';
        process.env.TURNSTILE_SECRET = 'secret-key';
        mockPrisma.section.findUnique.mockResolvedValue({
            data: { turnstileEnabled: true, turnstileSiteKey: 'turnstile-site-key' },
        });

        // Mock fetch for Cloudflare verification
        const originalFetch = global.fetch;
        global.fetch = jest.fn().mockResolvedValue({
            ok: true,
            json: async () => ({ success: false }),
        } as any);

        const ctx = createMockContext({
            consent: true,
            website: '',
            startedAt: Date.now() - 5000,
            turnstileToken: 'invalid-token',
        });

        try {
            await expect(guard.canActivate(ctx)).rejects.toThrow(HttpException);
        } finally {
            global.fetch = originalFetch;
        }
    });

    describe('with the settings the admin saves', () => {
        const originalFetch = global.fetch;
        const body = (extra: Record<string, unknown> = {}) => createMockContext({ consent: true, website: '', startedAt: Date.now() - 5000, ...extra });
        const settings = (data: Record<string, unknown>) => mockPrisma.section.findUnique.mockResolvedValue({ data });
        const cloudflare = (success: boolean) => (global.fetch = jest.fn().mockResolvedValue({ json: async () => ({ success }) }) as any);

        beforeEach(() => {
            customEnv.TURNSTILE_SECRET = 'secret-key';
        });
        afterEach(() => {
            global.fetch = originalFetch;
        });

        it('lets a verified token through', async () => {
            settings({ turnstileEnabled: true, turnstileSiteKey: 'site' });
            const fetchMock = cloudflare(true);
            await expect(guard.canActivate(body({ turnstileToken: 'good' }))).resolves.toBe(true);
            expect(String(fetchMock.mock.calls[0]![1]?.body)).toContain('response=good');
        });

        it.each([
            ['without a token', {}, true],
            ['with a token Cloudflare rejects', { turnstileToken: 'spent' }, false],
        ])('tells the visitor a submission %s was not accepted', async (_, extra, verified) => {
            settings({ turnstileEnabled: true, turnstileSiteKey: 'site' });
            cloudflare(verified);
            await expect(guard.canActivate(body(extra))).rejects.toMatchObject({ status: HttpStatus.FORBIDDEN });
        });

        it.each([
            ['no site key', { turnstileEnabled: true }, 'secret-key'],
            ['no secret', { turnstileEnabled: true, turnstileSiteKey: 'site' }, ''],
            ['switched off', { turnstileEnabled: false, turnstileSiteKey: 'site' }, 'secret-key'],
        ])('does not demand a token the website cannot ask for (%s)', async (_, data, secret) => {
            customEnv.TURNSTILE_SECRET = secret;
            delete process.env.TURNSTILE_SECRET;
            settings(data);
            await expect(guard.canActivate(body())).resolves.toBe(true);
        });

        it.each([
            ['Cloudflare is unreachable', () => Promise.reject(new Error('timeout'))],
            ['Cloudflare answers with something else', () => Promise.resolve({ json: () => Promise.reject(new Error('not JSON')) })],
            ['the secret is wrong', () => Promise.resolve({ json: async () => ({ success: false, 'error-codes': ['invalid-input-secret'] }) })],
        ])('tells the visitor the form failed when %s, instead of dropping it silently', async (_, answer) => {
            settings({ turnstileEnabled: true, turnstileSiteKey: 'site' });
            global.fetch = jest.fn().mockImplementation(answer) as any;
            await expect(guard.canActivate(body({ turnstileToken: 'good' }))).rejects.toMatchObject({ status: HttpStatus.SERVICE_UNAVAILABLE });
        });

        it('applies the saved minimum fill time', async () => {
            settings({ minFillSeconds: 10 });
            await expect(guard.canActivate(body())).rejects.toThrow(HttpException);
            settings({ minFillSeconds: 4 });
            await expect(guard.canActivate(body())).resolves.toBe(true);
        });
    });
});
