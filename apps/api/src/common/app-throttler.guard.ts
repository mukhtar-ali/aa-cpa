import { ExecutionContext, Injectable } from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';
import type { WebServerRequest } from './web-server.middleware';

/**
 * The per-IP limits, except for reads made by our own web server while it renders pages: those come from one address for every
 * visitor, so a limit there takes pages down for everybody. Writes stay limited, per visitor when the web server names one.
 */
@Injectable()
export class AppThrottlerGuard extends ThrottlerGuard {
    protected override async shouldSkip(context: ExecutionContext): Promise<boolean> {
        const req = context.switchToHttp().getRequest<WebServerRequest>();
        return !!req.fromWebServer && !req.forVisitor && (req.method === 'GET' || req.method === 'HEAD');
    }
}
