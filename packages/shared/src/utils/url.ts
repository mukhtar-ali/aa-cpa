/**
 * Returns the URL (normalised) when it is an absolute http(s) URL, otherwise undefined.
 *
 * CMS fields hold URLs that end up in `href` / `src` / `<link>` / `<meta>`. `new URL()` (and zod's
 * `.url()`) happily accept `javascript:alert(1)`, `data:` and `vbscript:` URLs, which turn a link into
 * script execution on click. Only http and https are allowed through here.
 */
export function safeHttpUrl(value: unknown): string | undefined {
    if (typeof value !== 'string') return undefined;
    const trimmed = value.trim();
    if (trimmed === '' || trimmed.length > 2048) return undefined;
    try {
        const url = new URL(trimmed);
        return url.protocol === 'https:' || url.protocol === 'http:' ? url.toString() : undefined;
    } catch {
        return undefined;
    }
}

export const isHttpUrl = (value: unknown): boolean => safeHttpUrl(value) !== undefined;

const SAFE_LINK_SCHEMES = new Set(['http:', 'https:', 'mailto:', 'tel:']);

/**
 * Whether an editor-typed link is safe to put in `href`: a site path, `#anchor`, `?query`, http(s), mailto or tel. Empty
 * means "no link" and passes. `javascript:`, `data:`, `vbscript:` and any other scheme fail. Same rule as the website's
 * `safeLink`, which still guards rendering; this keeps such values from being saved in the first place (ADM-25).
 */
export function isSafeLinkHref(value: unknown): boolean {
    if (typeof value !== 'string') return false;
    // Browsers ignore control characters and whitespace inside a scheme ("java<TAB>script:").
    const compact = value.replace(/[\u0000-\u001F\u007F\s]+/g, '');
    if (compact === '' || /^[/#?]/.test(compact)) return true;
    const scheme = /^([a-z][a-z0-9+.-]*):/i.exec(compact);
    return !scheme || SAFE_LINK_SCHEMES.has(`${(scheme[1] ?? '').toLowerCase()}:`);
}

/** Keys that hold a link an editor typed, in any section. */
const LINK_KEYS = new Set(['href', 'detailsHref', 'ctaLink', 'anchorUrl', 'mapUrl', 'mapHref']);

/** Paths (like `nav.2.href`) of every unsafe link in saved content, at any depth. */
export function findUnsafeLinks(data: unknown, path: string[] = []): string[] {
    if (Array.isArray(data)) return data.flatMap((item, i) => findUnsafeLinks(item, [...path, String(i)]));
    if (data === null || typeof data !== 'object') return [];
    return Object.entries(data as Record<string, unknown>).flatMap(([key, value]) =>
        typeof value === 'string' && LINK_KEYS.has(key)
            ? isSafeLinkHref(value) ? [] : [[...path, key].join('.')]
            : findUnsafeLinks(value, [...path, key]),
    );
}

export const UNSAFE_LINK_MESSAGE = 'Use a site path such as /about, an http(s) link, mailto: or tel:';
