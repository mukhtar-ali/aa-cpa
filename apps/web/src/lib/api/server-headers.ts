import { WEB_SERVER_HEADERS } from '@repo/shared';

/**
 * Identifies this server to the API (see `WEB_SERVER_HEADERS`). `WEB_SERVER_API_KEY` has no `NEXT_PUBLIC_` prefix, so it is never
 * part of a browser bundle. Without it nothing is added and the API limits this server like any single visitor.
 */
export function webServerHeaders(visitorIp?: string): Record<string, string> {
    const key = process.env.WEB_SERVER_API_KEY;
    if (!key) return {};
    return { [WEB_SERVER_HEADERS.key]: key, ...(visitorIp ? { [WEB_SERVER_HEADERS.visitorIp]: visitorIp } : {}) };
}
