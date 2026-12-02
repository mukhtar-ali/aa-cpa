import type { NavItem } from '@repo/design-system/types';
import type { Lang } from '@/src/lib/i18n/dictionaries';

function normalizePath(raw: string): string {
    const withoutQuery = raw.split(/[?#]/)[0] ?? '';
    const trimmed = withoutQuery.replace(/\/+$/, '');
    return trimmed || '/';
}

/**
 * Marks the navigation item matching `pathname` as `active: true` so desktop `Header` and `MobileNav`
 * set `aria-current="page"` and active styling. The home item (`/<lang>`) matches only the exact home path;
 * section items match both their index and any sub-page (e.g. `/ar/articles/slug` marks Articles).
 */
export function markActiveNav(nav: NavItem[], pathname: string, lang: Lang): NavItem[] {
    const current = normalizePath(pathname);
    const homePath = `/${lang}`;

    return nav.map((item) => {
        const href = normalizePath(item.href);
        const isHome = href === homePath || href === '/';
        const active = isHome ? current === href : current === href || current.startsWith(`${href}/`);
        return {
            ...item,
            active,
            ...(item.children ? { children: markActiveNav(item.children, pathname, lang) } : {}),
        };
    });
}
