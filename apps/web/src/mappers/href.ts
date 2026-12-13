import type { Lang } from '@/src/lib/i18n/dictionaries';

const ALLOWED_SCHEMES = new Set(['http:', 'https:', 'mailto:', 'tel:']);

/**
 * CMS links reach `<a href>` through design-system components that do not filter schemes. A `javascript:` or `data:` value would run
 * script on click, so anything but a relative path, `#`, `?`, http(s), mailto and tel becomes `#`.
 */
export function safeLink(href: string): string {
    const value = href.replace(/[\u0000-\u001F\u007F\s]+/g, '');
    if (value === '') return '#';
    // A leading slash (including protocol-relative `//host`) is a plain link; only script-capable schemes are the problem.
    if (/^[/#?]/.test(value)) return href.trim();
    const scheme = /^([a-z][a-z0-9+.-]*):/i.exec(value);
    if (!scheme) return href.trim();
    return ALLOWED_SCHEMES.has(`${scheme[1].toLowerCase()}:`) ? href.trim() : '#';
}

/** The contact page with the quote popup open, optionally with a service chosen. Without JavaScript it is the contact form. */
export const quotePath = (service?: string) => `/contact?quote=1${service ? `&service=${encodeURIComponent(service)}` : ''}`;

/** What an editor types as a link to open the quote popup: `#quote`, or `#quote:<service slug>`. */
const QUOTE_LINK = /^#quote(?::([^\s?&#]+))?$/;

/**
 * Internal paths get the locale prefix; absolute URLs, mailto:, tel: and #anchors are left alone (unsafe schemes become `#`).
 * `#quote` links become the quote address.
 */
export function localizeHref(lang: Lang, href: string): string {
    href = safeLink(href);
    const quote = QUOTE_LINK.exec(href);
    if (quote) href = quotePath(quote[1]);
    if (!href.startsWith('/') || href.startsWith('//')) return href;
    if (href === `/${lang}` || href.startsWith(`/${lang}/`) || href.startsWith(`/${lang}?`) || href.startsWith(`/${lang}#`)) return href;
    return href === '/' ? `/${lang}` : `/${lang}${href}`;
}
