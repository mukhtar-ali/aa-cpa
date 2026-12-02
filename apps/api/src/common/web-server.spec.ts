import { Controller, Get, INestApplication, MiddlewareConsumer, Module, NestModule, Post, Req } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { Throttle, ThrottlerModule } from '@nestjs/throttler';
import { WEB_SERVER_HEADERS } from '@repo/shared';
import type { Request } from 'express';
import { AppThrottlerGuard } from './app-throttler.guard';
import { isWebServerKey, WebServerMiddleware } from './web-server.middleware';

const KEY = 'k'.repeat(40);

@Controller()
class ProbeController {
    @Throttle({ default: { limit: 2, ttl: 60000 } })
    @Get('page')
    page(@Req() req: Request) {
        return { ip: req.ip };
    }

    @Throttle({ default: { limit: 2, ttl: 60000 } })
    @Post('form')
    form(@Req() req: Request) {
        return { ip: req.ip };
    }
}

@Module({
    imports: [ThrottlerModule.forRoot([{ name: 'default', ttl: 60000, limit: 60 }])],
    controllers: [ProbeController],
    providers: [{ provide: APP_GUARD, useClass: AppThrottlerGuard }],
})
class ProbeModule implements NestModule {
    configure(consumer: MiddlewareConsumer) {
        consumer.apply(WebServerMiddleware).forRoutes('*');
    }
}

describe('web server identification and rate limits', () => {
    const previous = process.env.WEB_SERVER_API_KEY;
    let app: INestApplication;
    let base: string;

    beforeEach(async () => {
        process.env.WEB_SERVER_API_KEY = KEY;
        const moduleRef = await Test.createTestingModule({ imports: [ProbeModule] }).compile();
        app = moduleRef.createNestApplication();
        await app.listen(0, '127.0.0.1');
        base = await app.getUrl();
    });

    afterEach(async () => {
        await app.close();
        if (previous === undefined) delete process.env.WEB_SERVER_API_KEY;
        else process.env.WEB_SERVER_API_KEY = previous;
    });

    const call = (method: 'get' | 'post', headers: Record<string, string>) =>
        fetch(`${base}${method === 'get' ? '/page' : '/form'}`, { method: method.toUpperCase(), headers });
    const send = async (method: 'get' | 'post', headers: Record<string, string>, times: number) => {
        const statuses: number[] = [];
        for (let i = 0; i < times; i++) statuses.push((await call(method, headers)).status);
        return statuses;
    };
    const asVisitor = (ip: string, key = KEY) => ({ [WEB_SERVER_HEADERS.key]: key, [WEB_SERVER_HEADERS.visitorIp]: ip });

    it('does not limit page reads by the web server', async () => {
        expect(await send('get', { [WEB_SERVER_HEADERS.key]: KEY }, 5)).toEqual([200, 200, 200, 200, 200]);
    });

    it('still limits reads without the key or with a wrong one', async () => {
        expect(await send('get', {}, 3)).toEqual([200, 200, 429]);
        expect(await send('get', { [WEB_SERVER_HEADERS.key]: 'wrong' }, 1)).toEqual([429]);
    });

    it('limits form posts for each visitor separately', async () => {
        expect(await send('post', asVisitor('203.0.113.1'), 3)).toEqual([201, 201, 429]);
        expect(await send('post', asVisitor('203.0.113.2'), 1)).toEqual([201]);
    });

    it('still limits posts by the web server when it names no visitor', async () => {
        expect(await send('post', { [WEB_SERVER_HEADERS.key]: KEY }, 3)).toEqual([201, 201, 429]);
    });

    it('ignores a visitor address sent without the key', async () => {
        const statuses = [];
        for (const ip of ['203.0.113.1', '203.0.113.2', '203.0.113.3']) {
            statuses.push(...(await send('post', asVisitor(ip, 'wrong'), 1)));
        }
        expect(statuses).toEqual([201, 201, 429]);
    });

    it('gives the visitor address to the handler only for a valid address', async () => {
        const ipFor = async (ip: string) => ((await (await call('post', asVisitor(ip))).json()) as { ip: string }).ip;
        expect(await ipFor('2001:db8::7')).toBe('2001:db8::7');
        expect(await ipFor('not-an-address')).toBe('127.0.0.1');
    });

    it('trusts nobody when no key is configured', async () => {
        process.env.WEB_SERVER_API_KEY = '';
        expect(await send('get', { [WEB_SERVER_HEADERS.key]: '' }, 3)).toEqual([200, 200, 429]);
        expect(isWebServerKey('', '')).toBe(false);
        expect(isWebServerKey(undefined, KEY)).toBe(false);
    });
});
