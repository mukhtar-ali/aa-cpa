import type { CaseStory, SectorSummary } from '@repo/design-system/types';
import type { Lang } from '@/src/lib/i18n/dictionaries';
import { clientRows } from './about';
import { toActionRef } from './actions';
import { toPageHero, type HeroApi } from './hero';
import { localizeHref } from './href';
import { arabicFallback } from './text-lang';
import { toImageRef, type ImageLike } from './image';

export interface SectorsPageApi {
    hero: HeroApi;
    statement: string;
    indexTitle: string;
    indexDescription: string;
    items?: { id: string; slug: string; title: string; summary: string; articleCount?: number; isFallback?: boolean }[];
    clients?: Parameters<typeof clientRows>[0];
    featuredBand?: { slug: string; articleCount?: number; bandTitle?: string; bandBody?: string; bandCtaLabel?: string; bandImage?: ImageLike } | null;
    caseStories?: { eyebrow: string; title: string; action?: Parameters<typeof toActionRef>[0]; items?: Record<string, any>[] };
}

/** A sector row links to that sector's articles and case stories (spec US1, research R2). */
export const sectorArticlesHref = (lang: Lang, slug: string) => localizeHref(lang, `/articles?sector=${encodeURIComponent(slug)}`);

export function toSectorsProps(api: SectorsPageApi, lang: Lang, readStoryLabel = '') {
    const sectors: SectorSummary[] = (api.items ?? []).map((s) => {
        const hasArticles = s.articleCount === undefined ? true : s.articleCount > 0;
        return {
            id: s.id,
            slug: s.slug,
            title: s.title,
            summary: s.summary,
            ...(hasArticles ? { href: sectorArticlesHref(lang, s.slug) } : {}),
            ...arabicFallback(s, lang),
        };
    });
    const stories: CaseStory[] = (api.caseStories?.items ?? []).map((n) => ({
        title: String(n.title),
        sector: String(n.sector || n.category || ''),
        service: String(n.excerpt || n.service || '') || undefined,
        image: toImageRef(n.image as ImageLike),
        href: localizeHref(lang, String(n.href)),
        ctaLabel: readStoryLabel,
        ...arabicFallback(n, lang),
    }));
    const band = api.featuredBand;
    const bandHasArticles = band?.articleCount === undefined ? true : band.articleCount > 0;
    const featured = band?.bandTitle
        ? {
              title: band.bandTitle,
              body: band.bandBody ?? '',
              action: band.bandCtaLabel && bandHasArticles ? { label: band.bandCtaLabel, href: sectorArticlesHref(lang, band.slug) } : undefined,
              image: toImageRef(band.bandImage, { decorative: true }),
          }
        : undefined;
    return {
        hero: toPageHero(api.hero, lang),
        statement: api.statement,
        marqueeRows: clientRows(api.clients ?? []),
        index: { title: api.indexTitle, description: api.indexDescription, sectors },
        featured,
        caseStories: api.caseStories && { eyebrow: api.caseStories.eyebrow, title: api.caseStories.title, action: api.caseStories.action ? toActionRef(api.caseStories.action, lang) : undefined, items: stories },
    };
}
