import { createHash, timingSafeEqual } from 'node:crypto';
import { isIP } from 'node:net';
import { Injectable, NestMiddleware } from '@nestjs/common';
import { WEB_SERVER_HEADERS } from '@repo/shared';
import { NextFunction, Request, Response } from 'express';

export type WebServerRequest = Request & {
    /** Set when the request carries the key of our own web server. */
    fromWebServer?: boolean;
    /** Set when that web server also named the visitor it is acting for; `req.ip` is then that visitor. */
    forVisitor?: boolean;
};

const digest = (value: string) => createHash('sha256').update(value).digest();

/** Constant-time comparison. An unset key trusts nobody. */
export function isWebServerKey(given: unknown, expected = process.env.WEB_SERVER_API_KEY): boolean {
    if (!expected?.trim() || typeof given !== 'string') return false;
    return timingSafeEqual(digest(given), digest(expected));
}

/**
 * Recognises our own web server (header contract: `WEB_SERVER_HEADERS`). When it forwards a visitor's address, `req.ip` becomes that
 * address, so per-visitor rate limits, the Turnstile check and the consent record see the visitor instead of the web server. This
 * does not depend on TRUST_PROXY, because a proxy between the two apps rewrites X-Forwarded-For with the web server's own address.
 */
@Injectable()
export class WebServerMiddleware implements NestMiddleware {
    use(req: WebServerRequest, _res: Response, next: NextFunction) {
        if (isWebServerKey(req.headers[WEB_SERVER_HEADERS.key])) {
            req.fromWebServer = true;
            const visitor = req.headers[WEB_SERVER_HEADERS.visitorIp];
            if (typeof visitor === 'string' && isIP(visitor)) {
                req.forVisitor = true;
                Object.defineProperty(req, 'ip', { value: visitor, configurable: true, enumerable: true });
            }
        }
        next();
    }
}
