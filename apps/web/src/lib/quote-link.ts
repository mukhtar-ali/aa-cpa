/** The quote request a link asks for (`/{lang}/contact?quote=1&service=…`, see `quotePath`), or `null` for any other link. */
export function quoteRequestOf(href: string, lang: string, origin: string): { service?: string } | null {
    let url: URL;
    try {
        url = new URL(href, origin);
    } catch {
        return null;
    }
    if (url.origin !== origin || url.pathname.replace(/\/$/, '') !== `/${lang}/contact` || !url.searchParams.has('quote')) return null;
    const service = url.searchParams.get('service');
    return service ? { service } : {};
}
