import { HttpStatus } from '@nestjs/common';
import { OgController } from './og.controller';
import { OgService } from './og.service';

const makeRes = () => {
    const headers: Record<string, string> = {};
    const state: { status?: number; body?: any } = {};
    const res: any = {
        setHeader: jest.fn((k: string, v: string) => {
            headers[k.toLowerCase()] = v;
        }),
        status: jest.fn((s: number) => {
            state.status = s;
            return res;
        }),
        send: jest.fn((b: any) => {
            state.body = b;
            return res;
        }),
    };
    return { res, headers, state };
};

describe('OgController', () => {
    let controller: OgController;
    let ogService: jest.Mocked<OgService>;

    beforeEach(() => {
        ogService = {
            render: jest.fn(),
        } as any;
        controller = new OgController(ogService);
    });

    it.each([
        { type: 'page' as const, key: 'home', lang: 'ar' as const },
        { type: 'service' as const, key: 'external-audit', lang: 'ar' as const },
        { type: 'article' as const, key: 'weekly-compliance-reporting', lang: 'ar' as const },
        { type: 'job' as const, key: 'senior-auditor', lang: 'en' as const },
        { type: 'sector' as const, key: 'contracting-construction', lang: 'ar' as const },
    ])('returns 200 PNG with headers for type=$type key=$key', async (query) => {
        const fakeBuffer = Buffer.from('fake-png-data');
        const fakeHash = 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855';

        ogService.render.mockResolvedValue({
            buffer: fakeBuffer,
            hash: fakeHash,
        });

        const { res, headers, state } = makeRes();
        await controller.render(query, { headers: {} }, res);

        expect(ogService.render).toHaveBeenCalledWith(query);
        expect(state.status).toBe(HttpStatus.OK);
        expect(headers['content-type']).toBe('image/png');
        expect(headers['etag']).toBe(`"${fakeHash}"`);
        expect(headers['cache-control']).toBe('public, max-age=31536000, immutable');
        expect(state.body).toBe(fakeBuffer);
    });

    it('returns 304 Not Modified when If-None-Match matches the ETag hash', async () => {
        const fakeBuffer = Buffer.from('fake-png-data');
        const fakeHash = 'abc123hash';

        ogService.render.mockResolvedValue({
            buffer: fakeBuffer,
            hash: fakeHash,
        });

        const { res, state } = makeRes();
        const req: any = {
            headers: {
                'if-none-match': `"${fakeHash}"`,
            },
        };

        await controller.render({ type: 'page', key: 'about', lang: 'ar' }, req, res);

        expect(state.status).toBe(HttpStatus.NOT_MODIFIED);
        expect(res.setHeader).not.toHaveBeenCalled();
    });

    it('returns 200 fallback PNG for a missing key when backed by OgService', async () => {
        const mockPrisma: any = {
            seo: { findUnique: jest.fn().mockResolvedValue(null) },
            service: { findFirst: jest.fn().mockResolvedValue(null) },
            news: { findFirst: jest.fn().mockResolvedValue(null) },
            job: { findFirst: jest.fn().mockResolvedValue(null) },
            sector: { findFirst: jest.fn().mockResolvedValue(null) },
        };
        const realController = new OgController(new OgService(mockPrisma));
        const { res, headers, state } = makeRes();

        await realController.render({ type: 'article', key: 'does-not-exist', lang: 'ar' }, { headers: {} }, res);

        expect(state.status).toBe(HttpStatus.OK);
        expect(headers['content-type']).toBe('image/png');
        expect(Buffer.isBuffer(state.body)).toBe(true);
        expect(state.body.subarray(0, 4)).toEqual(Buffer.from([0x89, 0x50, 0x4e, 0x47]));
    });
});
