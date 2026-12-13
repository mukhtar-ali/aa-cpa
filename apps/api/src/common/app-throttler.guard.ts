import { ExecutionContext, Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ThrottlerGuard } from '@nestjs/throttler';
import { customEnv } from '@/config/custom-env';
import type { WebServerRequest } from './web-server.middleware';

/** Where @nestjs/throttler keeps a route's or controller's own @Throttle() limit for the default throttler. */
const OWN_LIMIT_KEY = 'THROTTLER:LIMITdefault';

/**
 * The request limits. Two exceptions to counting per IP address:
 *
 * - Reads made by our own web server while it renders pages are not limited: those come from one address for every visitor,
 *   so a limit there takes pages down for everybody. Writes stay limited, per visitor when the web server names one.
 * - Signed-in staff are counted per account, because an office shares one address. Only a token this API signed counts, and
 *   routes with a limit of their own (sign-in, password reset, public forms, uploads) stay per address.
 */
@Injectable()
export class AppThrottlerGuard extends ThrottlerGuard {
    private readonly jwt = new JwtService();

    protected override async shouldSkip(context: ExecutionContext): Promise<boolean> {
        const req = context.switchToHttp().getRequest<WebServerRequest>();
        return !!req.fromWebServer && !req.forVisitor && (req.method === 'GET' || req.method === 'HEAD');
    }

    protected override async getTracker(req: Record<string, any>, context?: ExecutionContext): Promise<string> {
        const account = context && !this.hasOwnLimit(context) ? await this.signedInAccount(req.headers?.authorization) : null;
        return account ?? req.ip;
    }

    private hasOwnLimit(context: ExecutionContext): boolean {
        return this.reflector.getAllAndOverride(OWN_LIMIT_KEY, [context.getHandler(), context.getClass()]) !== undefined;
    }

    private async signedInAccount(authorization: unknown): Promise<string | null> {
        const [type, token] = typeof authorization === 'string' ? authorization.split(' ') : [];
        if (type !== 'Bearer' || !token || !customEnv.JWT_SECRET) return null;
        try {
            const { id } = await this.jwt.verifyAsync<{ id?: string | number }>(token, { secret: customEnv.JWT_SECRET });
            return id === undefined ? null : `account:${id}`;
        } catch {
            return null;
        }
    }
}
