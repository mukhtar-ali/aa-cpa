import { NextRequest, NextResponse } from 'next/server';
import { getLabels } from '@/src/lib/i18n/dictionaries';
import { getRedirectMap, matchRedirect, reportRedirectHit } from '@/src/lib/redirects';
import { getMaintenance } from '@/src/lib/maintenance';
import { PREVIEW_TOKEN_COOKIE, verifyPreviewToken } from '@/src/lib/preview';
import { clientIpFrom } from '@/src/lib/client-ip';
import { createNonce, cspHeaderName, buildCsp, securityHeaders } from '@/src/lib/security-headers';
import { LOCALE_COOKIE, LOCALE_COOKIE_OPTIONS, localeOfPath, negotiateLocale } from '@/src/lib/i18n/negotiate';

const escapeHtml = (value: string) => value.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/**
 * 503 page used while maintenance mode is on (research R7). Plain HTML: it must not depend on the API or the app shell.
 * `message` is the one written in the admin; without it the standard text is shown.
 */
export function maintenanceResponse(lang: 'ar' | 'en', message?: string): NextResponse {
    const labels = getLabels(lang).states;
    const html = `<!doctype html><html lang="${lang}" dir="${lang === 'ar' ? 'rtl' : 'ltr'}"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex">
<title>${escapeHtml(labels.maintenanceTitle)}</title></head>
<body style="font-family:system-ui,sans-serif;display:grid;place-items:center;min-height:100vh;margin:0;text-align:center">
<main style="max-width:40rem;padding:1.5rem"><h1>${escapeHtml(labels.maintenanceTitle)}</h1><p style="white-space:pre-line">${escapeHtml(message || labels.maintenanceBody)}</p></main></body></html>`;
    return new NextResponse(html, {
        status: 503,
        headers: { 'content-type': 'text/html; charset=utf-8', 'retry-after': '3600', 'cache-control': 'no-store' },
    });
}

/** Adds the security headers (feature 004, T025) to whatever response the proxy produced. */
function withSecurityHeaders(response: NextResponse, nonce: string): NextResponse {
    for (const [name, value] of Object.entries(securityHeaders(process.env, nonce))) response.headers.set(name, value);
    return response;
}

export async function proxy(request: NextRequest) {
    const nonce = createNonce();
    return withSecurityHeaders(await handle(request, nonce), nonce);
}

async function handle(request: NextRequest, nonce: string) {
    const { pathname } = request.nextUrl;
    const pathLocale = localeOfPath(pathname);
    const cookie = request.cookies.get(LOCALE_COOKIE)?.value;
    // A name with an extension is a file (robots.txt, sitemap.xml) or an address of the old website (about.php). Under a
    // language prefix it is a page address like any other (answered 404), and `/.well-known/` is never a page.
    const isFile = !pathLocale && (/\.[^/]*$/.test(pathname) || pathname.startsWith('/.well-known/'));

    // An editor with a preview link the API signed may look at the site while it is closed. The plain `cpa_preview` flag
    // cookie does not count: anyone can set it.
    const editor = Boolean(
        verifyPreviewToken(request.cookies.get(PREVIEW_TOKEN_COOKIE)?.value, process.env.PREVIEW_SECRET ?? ''),
    );
    if (!isFile && !editor) {
        const lang = pathLocale ?? negotiateLocale({ cookie, acceptLanguage: request.headers.get('accept-language') });
        const forced = process.env.MAINTENANCE_MODE === 'true';
        const state = await getMaintenance(lang);
        if (forced || state.enabled) return maintenanceResponse(lang, state.message);
    }

    // Legacy and renamed URLs (feature 004): looked up before locale handling because old paths carry no locale prefix.
    const redirect = matchRedirect(await getRedirectMap(), pathname, request.nextUrl.search);
    if (redirect) {
        reportRedirectHit(redirect.key, clientIpFrom(request.headers));
        const target = redirect.location.startsWith('/') ? new URL(redirect.location, request.url) : redirect.location;
        return NextResponse.redirect(target, redirect.status);
    }

    // Files are served (or answered 404) as they are: no language prefix.
    if (isFile) return NextResponse.next();

    if (pathLocale) {
        const requestHeaders = new Headers(request.headers);
        requestHeaders.set('x-locale', pathLocale);
        // Next applies the nonce to its own scripts when it finds it in the request's CSP header; the layout reads x-nonce for ours.
        requestHeaders.set('x-nonce', nonce);
        if (process.env.NODE_ENV === 'production') requestHeaders.set(cspHeaderName(), buildCsp(process.env, nonce));
        const response = NextResponse.next({ request: { headers: requestHeaders } });
        // An editor previewing drafts (cookie from /api/preview) must never be indexed or cached by a shared cache.
        if (editor || request.cookies.get('cpa_preview')?.value === '1') {
            response.headers.set('x-robots-tag', 'noindex, nofollow');
            response.headers.set('cache-control', 'private, no-store');
        }
        // Following a language link is the switch: remember it.
        if (cookie !== pathLocale) response.cookies.set(LOCALE_COOKIE, pathLocale, LOCALE_COOKIE_OPTIONS);
        return response;
    }

    const locale = negotiateLocale({ cookie, acceptLanguage: request.headers.get('accept-language') });
    const url = request.nextUrl.clone();
    url.pathname = `/${locale}${pathname}`;
    const response = NextResponse.redirect(url);
    response.cookies.set(LOCALE_COOKIE, locale, LOCALE_COOKIE_OPTIONS);
    return response;
}

export const config = {
    // Paths with a dot are included so that old `.html` and `.php` addresses can redirect; the site's own asset folders are not.
    matcher: ['/((?!api|_next/static|_next/image|favicon|images/|uploads/|reference/).*)'],
};
