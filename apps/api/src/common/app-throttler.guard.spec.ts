import { Controller, Get, INestApplication, Module, Post } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { Throttle, ThrottlerModule } from '@nestjs/throttler';
import { customEnv } from '@/config/custom-env';
import { AppThrottlerGuard } from './app-throttler.guard';

@Controller()
class ProbeController {
    @Get('screen')
    screen() {
        return {};
    }

    @Throttle({ default: { limit: 2, ttl: 60000 } })
    @Post('sign-in')
    signIn() {
        return {};
    }
}

@Module({
    imports: [ThrottlerModule.forRoot([{ name: 'default', ttl: 60000, limit: 2 }])],
    controllers: [ProbeController],
    providers: [{ provide: APP_GUARD, useClass: AppThrottlerGuard }],
})
class ProbeModule {}

describe('rate limits for signed-in staff', () => {
    const secret = 's'.repeat(40);
    const previous = customEnv.JWT_SECRET;
    let app: INestApplication;
    let base: string;

    beforeEach(async () => {
        customEnv.JWT_SECRET = secret;
        const moduleRef = await Test.createTestingModule({ imports: [ProbeModule] }).compile();
        app = moduleRef.createNestApplication();
        await app.listen(0, '127.0.0.1');
        base = await app.getUrl();
    });

    afterEach(async () => {
        await app.close();
        customEnv.JWT_SECRET = previous;
    });

    const token = (id: string, signedWith = secret) => new JwtService().sign({ id }, { secret: signedWith });
    const send = async (path: 'screen' | 'sign-in', times: number, bearer?: string) => {
        const statuses: number[] = [];
        for (let i = 0; i < times; i++) {
            const response = await fetch(`${base}/${path}`, {
                method: path === 'screen' ? 'GET' : 'POST',
                headers: bearer ? { authorization: `Bearer ${bearer}` } : {},
            });
            statuses.push(response.status);
        }
        return statuses;
    };

    it('counts each account separately, although they share an address', async () => {
        expect(await send('screen', 3, token('amal'))).toEqual([200, 200, 429]);
        expect(await send('screen', 1, token('badr'))).toEqual([200]);
        expect(await send('screen', 1)).toEqual([200]);
    });

    it('keeps the count of one account across its tokens', async () => {
        await send('screen', 2, token('amal'));
        const later = new JwtService().sign({ id: 'amal', again: true }, { secret });
        expect(await send('screen', 1, later)).toEqual([429]);
    });

    it('counts by address for a token it did not sign', async () => {
        const forged = ['a', 'b', 'c'].map((id) => token(id, 'x'.repeat(40)));
        const statuses: number[] = [];
        for (const bearer of forged) statuses.push(...(await send('screen', 1, bearer)));
        expect(statuses).toEqual([200, 200, 429]);
    });

    it('counts by address where a route has its own limit, signed in or not', async () => {
        const statuses: number[] = [];
        for (const id of ['a', 'b', 'c']) statuses.push(...(await send('sign-in', 1, token(id))));
        expect(statuses).toEqual([201, 201, 429]);
    });
});
