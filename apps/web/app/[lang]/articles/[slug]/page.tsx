import type { Metadata } from 'next';
import { notFound, permanentRedirect } from 'next/navigation';
import { formatDate } from '@repo/design-system/lib';
import { endpoint } from '@repo/shared';
import { Container, Section } from '@repo/design-system/layout';
import { ArticleBody, ArticleHeader, AuthorCard, RelatedCarousel, ShareBox, TableOfContents } from '@repo/design-system/sections';
import { ApiError, apiGet } from '@/src/lib/api/client';
import { tags } from '@/src/lib/api/endpoints';
import { ShareTracker } from '@/src/components/ShareTracker';
import { getLabels, isLang, type Lang } from '@/src/lib/i18n/dictionaries';
import { buildMetadata, siteUrl } from '@/src/lib/seo/page-metadata';
import { articlePath, readingTime, toArticleDetailProps, type ArticleDetailApi } from '@/src/mappers/articles';
import { localizeHref } from '@/src/mappers/href';
import { toPageSeo } from '@/src/mappers/seo';
import { JsonLd } from '@/src/components/JsonLd';
import { buildArticleJsonLd, buildBreadcrumbJsonLd } from '@/src/lib/seo/json-ld';

type Props = { params: Promise<{ lang: string; slug: string }> };

export const dynamic = 'force-dynamic';

const load = (slug: string, lang: Lang) => apiGet<ArticleDetailApi>(`${endpoint.news.getBySlugWeb}/${slug}`, { lang, tags: [tags.article(slug), tags.articles] });

export async function generateMetadata({ params }: Props): Promise<Metadata> {
    const { lang, slug } = await params;
    if (!isLang(lang)) return {};
    const page = await load(slug, lang).catch(() => null);
    if (!page || page.redirectTo) return {};
    return buildMetadata({ lang, path: articlePath(slug), seo: toPageSeo(page.seo), fallbackTitle: page.title, fallbackDescription: page.excerpt });
}

/** Article and case story (Figma 506:2706): header, body with contents, author, share, related. */
export default async function ArticlePage({ params }: Props) {
    const { lang, slug } = await params;
    if (!isLang(lang)) notFound();
    const labels = getLabels(lang);
    const t = labels.articles;

    let api: ArticleDetailApi;
    try {
        api = await load(slug, lang);
    } catch (error) {
        if (error instanceof ApiError && error.isNotFound) notFound();
        throw error;
    }
    if (api.redirectTo) permanentRedirect(localizeHref(lang, articlePath(api.redirectTo)));

    const a = toArticleDetailProps(api, lang);
    // The same Gregorian calendar and digits as the article cards (`ar-SA` alone would print the Hijri year).
    const date = formatDate(a.date, lang, { day: 'numeric', month: 'long', year: 'numeric' });
    const meta = a.readingMinutes ? `${date} · ${readingTime(a.readingMinutes, t, lang)}` : date;
    const url = `${siteUrl()}/${lang}${articlePath(slug)}`;
    const shareLabels = { copyLink: t.copyLink, whatsapp: t.whatsapp, linkedin: t.linkedin, x: t.x, copy: t.copy, copied: t.copied, copyFailed: t.copyFailed };
    const networks = { [t.copyLink]: 'copy', [t.copy]: 'copy', [t.whatsapp]: 'whatsapp', [t.linkedin]: 'linkedin', [t.x]: 'x' } as const;
    // The same sharing in three places (Figma 506:2706): beside the author, under the text and in the side column.
    const share = (variant: 'inline' | 'bar' | 'card') => (
        <ShareTracker networks={{ ...networks }}>
            <ShareBox
                variant={variant}
                url={url}
                title={variant === 'bar' ? t.shareBarTitle : t.shareTitle}
                description={variant === 'bar' ? t.shareBarBody : undefined}
                shareText={a.title}
                labels={shareLabels}
            />
        </ShareTracker>
    );

    const breadcrumbs = [
        { label: labels.home.home, href: localizeHref(lang, '/') },
        { label: t.articles, href: localizeHref(lang, '/articles') },
        { label: a.title, href: url },
    ];
    const breadcrumbJsonLd = buildBreadcrumbJsonLd({ items: breadcrumbs });
    const coverImage = typeof api.image === 'string' ? api.image : (api.image && 'src' in api.image ? (api.image as { src?: string }).src : undefined);
    const articleJsonLd = buildArticleJsonLd({
        lang,
        slug,
        title: api.title,
        excerpt: api.excerpt,
        date: api.date,
        image: coverImage,
        author: api.author ? { name: api.author.name, role: api.author.role } : null,
        tags: api.tags,
    });

    return (
        <>
            <JsonLd data={[breadcrumbJsonLd, articleJsonLd].filter(Boolean) as Record<string, unknown>[]} />
            <Section tone="page" spacing="sm" className="pt-10 pb-0">
                <Container>
                    <ArticleHeader
                        breadcrumbs={breadcrumbs}
                        breadcrumbsLabel={labels.home.breadcrumbs}
                        category={a.category}
                        title={a.title}
                        author={a.author ?? { name: '' }}
                        meta={meta}
                        dateISO={a.date}
                        share={share('inline')}
                        cover={a.cover}
                        textLang={a.textLang}
                    />
                </Container>
            </Section>
            <Section tone="page" spacing="none" className="pt-7.5 pb-25">
                <Container className="grid items-start gap-6 lg:grid-cols-[1fr_22.75rem]">
                    {/* Arabic-only fallback on an English page is marked so screen readers and the layout switch direction (FR-013). */}
                    <div
                        lang={a.isFallback && lang === 'en' ? 'ar' : undefined}
                        dir={a.isFallback && lang === 'en' ? 'rtl' : undefined}
                        className="flex min-w-0 flex-col gap-10 rounded-section border border-solid border-border-subtle bg-bg-surface p-6 lg:p-11.75"
                    >
                        {a.isFallback && lang === 'en' && <p className="rounded-cta bg-bg-surface-ice p-4 text-body-sm" lang="en" dir="ltr">{labels.common.translationFallback}</p>}
                        <ArticleBody tags={a.tags} tagsLabel={t.tags}>
                            <div className="ds-prose" dangerouslySetInnerHTML={{ __html: a.bodyHtml }} />
                        </ArticleBody>
                        {share('bar')}
                    </div>
                    <aside className="flex min-w-0 flex-col gap-6">
                        {a.toc.length > 0 && <TableOfContents title={t.toc} label={t.toc} locale={lang} items={a.toc} />}
                        {share('card')}
                        {a.author && <AuthorCard author={a.author} />}
                    </aside>
                </Container>
            </Section>
            {a.related.length > 0 && (
                <Section tone="ice" className="overflow-hidden lg:py-20">
                    <Container>
                        <RelatedCarousel eyebrow={t.relatedEyebrow} title={t.relatedTitle} articles={a.related} readMoreLabel={labels.home.readMore} prevLabel={t.prev} nextLabel={t.nextSlide} progressLabel={t.relatedProgress} locale={lang} />
                    </Container>
                </Section>
            )}
        </>
    );
}
