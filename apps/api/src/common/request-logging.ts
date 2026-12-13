import { WEB_SERVER_HEADERS } from '@repo/shared';
import type { Options } from 'pino-http';

/**
 * Whoever can read the request log must not be able to act as the people in it, so nothing that signs a request in or opens a
 * protected link is written: these headers, the cookies the API sets, and `token`/`sig` query parameters.
 */
const SECRET_REQUEST_HEADERS = ['authorization', 'cookie', 'x-csrf-token', 'x-preview-token', WEB_SERVER_HEADERS.key];
const SECRET_QUERY_PARAMS = ['token', 'sig'];

const CENSOR = '[Redacted]';
const SECRET_IN_URL = new RegExp(`([?&](?:${SECRET_QUERY_PARAMS.join('|')})=)[^&#]*`, 'gi');

const scrubUrl = <T>(value: T): T | string => (typeof value === 'string' ? value.replace(SECRET_IN_URL, `$1${CENSOR}`) : value);

type Serialized = { url?: string; headers?: Record<string, unknown> };

/** A copy with `name` scrubbed: the serialized object shares its headers with the live request, which must stay intact. */
const withScrubbedHeader = (headers: Serialized['headers'], name: string) =>
    headers?.[name] === undefined ? headers : { ...headers, [name]: scrubUrl(headers[name]) };

export const requestLogRedaction = {
    redact: {
        paths: [
            ...SECRET_REQUEST_HEADERS.map((name) => `req.headers["${name}"]`),
            ...SECRET_QUERY_PARAMS.map((name) => `req.query.${name}`),
            'res.headers["set-cookie"]',
        ],
        censor: CENSOR,
    },
    serializers: {
        req: (req: Serialized) => ({ ...req, url: scrubUrl(req.url), headers: withScrubbedHeader(req.headers, 'referer') }),
        res: (res: Serialized) => ({ ...res, headers: withScrubbedHeader(res.headers, 'location') }),
    },
} satisfies Options;
