'use client';

import { usePathname } from 'next/navigation';
import { Header, type HeaderProps } from '@repo/design-system/layout';
import type { Lang } from '@/src/lib/i18n/dictionaries';
import { markActiveNav } from './active-nav';

export interface SiteHeaderProps extends HeaderProps {
    lang: Lang;
}

/** Client wrapper around design-system `Header` that marks the current route (and section sub-pages) active. */
export function SiteHeader({ lang, nav, ...props }: SiteHeaderProps) {
    const pathname = usePathname();
    const activeNav = markActiveNav(nav, pathname ?? `/${lang}`, lang);
    return <Header {...props} nav={activeNav} />;
}
