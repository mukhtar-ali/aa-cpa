import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { endpoint } from '@repo/shared';
import { Container, Section } from '@repo/design-system/layout';
import { CredentialsGrid, EmptyState, GapSection, HomeHero, LogoMarquee, NewsGrid, PhotoQuoteBand, ProcessSteps, ReasonsSection, SectionHeading, ServiceTabs } from '@repo/design-system/sections';
import { apiGet, ApiError } from '@/src/lib/api/client';
import { tags } from '@/src/lib/api/endpoints';
import { EstimatorBlock } from '@/src/components/EstimatorBlock';
import { getLabels, isLang } from '@/src/lib/i18n/dictionaries';
import { type WithEstimator } from '@/src/mappers/estimator';
import { toHomeProps, type HomeApi } from '@/src/mappers/home';
import { localizeHref } from '@/src/mappers/href';
import { toPageSeo } from '@/src/mappers/seo';
import { buildMetadata } from '@/src/lib/seo/page-metadata';
import { JsonLd } from '@/src/components/JsonLd';
import { buildOrganizationJsonLd } from '@/src/lib/seo/json-ld';

type Props = { params: Promise<{ lang: string }> };

const load = (lang: 'ar' | 'en') => apiGet<HomeApi & WithEstimator & { seo?: unknown }>(endpoint.pages.home, { lang, tags: [tags.page('home')] });

// Rendered per request: CI builds the web app without an API, so a build-time prerender would fail. The API calls themselves are
// cached and revalidated by tag (`apiGet`), so this does not hit the API on every visit.
export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: Props): Promise<Metadata> {
    const { lang } = await params;
    if (!isLang(lang)) return {};
    const page = await load(lang).catch(() => null);
    return buildMetadata({ lang, path: '', seo: toPageSeo(page?.seo), fallbackTitle: getLabels(lang).meta.home });
}

/** Home (Figma 411:169). Sections are the design-system ones; this page only maps CMS content onto them. */
export default async function HomePage({ params }: Props) {
    const { lang } = await params;
    if (!isLang(lang)) notFound();
    const labels = getLabels(lang);

    let api: HomeApi & WithEstimator & { seo?: unknown };
    try {
        api = await load(lang);
    } catch (error) {
        if (error instanceof ApiError && error.isNotFound) notFound();
        throw error;
    }
    const h = toHomeProps(api, lang);
    if (!h.hero.image) return <EmptyState title={labels.states.emptyTitle} body={labels.states.emptyBody} />;

    const orgJsonLd = buildOrganizationJsonLd({ lang });

    return (
        <>
            <JsonLd data={orgJsonLd} />
            <div className="relative bg-bg-hero">
                <HomeHero title={h.hero.title} body={h.hero.body} actions={h.hero.actions} image={h.hero.image} />
            </div>
            <GapSection {...h.gap} images={h.gap.images as never} className="relative z-10 -mt-8 rounded-t-section" />
            {h.marquee.rows.length > 0 && <LogoMarquee className="pt-9 pb-20" label={labels.home.clients} rows={h.marquee.rows} pauseLabel={labels.home.pauseMarquee} />}
            {h.services.items.length > 0 && (
                <ServiceTabs
                    eyebrow={h.services.head?.eyebrow}
                    title={h.services.head?.title ?? ''}
                    headline={h.services.head?.intro}
                    headlineAccent={h.services.head?.accent}
                    services={h.services.items}
                    tabsLabel={labels.home.servicesTabs}
                />
            )}
            {/* One dark block in Figma (411:3728 + 585:6030): rounded at the top of the reasons and the bottom of the credentials. */}
            {h.reasons.image && <ReasonsSection {...h.reasons} image={h.reasons.image} locale={lang} className={h.credentials.logos.length > 0 ? 'rounded-b-none pb-0' : undefined} />}
            {h.credentials.logos.length > 0 && <CredentialsGrid {...h.credentials} className="rounded-b-section pt-16 pb-16" />}
            <Section tone="page" className="lg:py-20">
                <Container className="flex flex-col gap-10">
                    <SectionHeading eyebrow={h.process.eyebrow} eyebrowTone="plain" title={h.process.title} accent={h.process.accent} description={h.process.description} descriptionClassName="font-bold lg:max-w-115 lg:pb-3.5 lg:leading-[1.42]" className="[&>div:first-child]:gap-3.5" split />
                    <ProcessSteps steps={h.process.steps} locale={lang} />
                </Container>
            </Section>
            {h.quote.image && <PhotoQuoteBand variant="home" {...h.quote} image={h.quote.image} />}
            {h.news.articles.length > 0 && (
                <Section tone="ice" className="lg:pt-15 lg:pb-26">
                    <Container className="flex flex-col gap-7">
                        <SectionHeading eyebrow={h.news.head?.eyebrow} title={h.news.head?.title ?? ''} split action={{ label: h.news.head?.action?.label ?? labels.common.viewAll, href: localizeHref(lang, h.news.head?.action?.href ?? '/articles') }} />
                        <NewsGrid articles={h.news.articles} readMoreLabel={labels.home.readMore} locale={lang} badgeTone="gradient" />
                    </Container>
                </Section>
            )}
            <EstimatorBlock variant="home" lang={lang} estimator={api.estimator} testimonial={api.testimonial} />
        </>
    );
}
