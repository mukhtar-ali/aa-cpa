import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { endpoint } from '@repo/shared';
import { Container, PageHero, Section } from '@repo/design-system/layout';
import { CaseStoryCard, LogoMarquee, PhotoQuoteBand, SectionHeading, SectorIndex, Statement } from '@repo/design-system/sections';
import { getPage, tryGetPage } from '@/src/lib/api/pages';
import { getLabels, isLang } from '@/src/lib/i18n/dictionaries';
import { buildMetadata } from '@/src/lib/seo/page-metadata';
import { toPageSeo } from '@/src/mappers/seo';
import { EstimatorBlock } from '@/src/components/EstimatorBlock';
import { type WithEstimator } from '@/src/mappers/estimator';
import { toSectorsProps, type SectorsPageApi } from '@/src/mappers/sectors';
import { localizeHref } from '@/src/mappers/href';
import { JsonLd } from '@/src/components/JsonLd';
import { buildBreadcrumbJsonLd } from '@/src/lib/seo/json-ld';

type Props = { params: Promise<{ lang: string }> };

// Rendered per request: CI builds the web app without an API, so a build-time prerender would fail. The API calls themselves are
// cached and revalidated by tag (`apiGet`), so this does not hit the API on every visit.
export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: Props): Promise<Metadata> {
    const { lang } = await params;
    if (!isLang(lang)) return {};
    const page = await tryGetPage<SectorsPageApi & { seo?: unknown }>(endpoint.pages.sectors, 'sectors', lang);
    return buildMetadata({ lang, path: '/sectors', seo: toPageSeo(page?.seo), fallbackTitle: page?.hero.title ?? getLabels(lang).meta.sectors });
}

/** Sectors (Figma 547:4555): hero, statement, sector index linking to each sector's articles, case stories. */
export default async function SectorsPage({ params }: Props) {
    const { lang } = await params;
    if (!isLang(lang)) notFound();
    const labels = getLabels(lang);
    const raw = await getPage<SectorsPageApi & WithEstimator>(endpoint.pages.sectors, 'sectors', lang);
    const s = toSectorsProps(raw, lang, labels.articles.readStory);

    const breadcrumbs = [
        { label: labels.home.home, href: localizeHref(lang, '/') },
        { label: s.hero.title, href: localizeHref(lang, '/sectors') },
    ];
    const breadcrumbJsonLd = buildBreadcrumbJsonLd({ items: breadcrumbs });

    return (
        <>
            <JsonLd data={breadcrumbJsonLd} />
            <PageHero title={s.hero.title} subtitle={s.hero.subtitle} image={s.hero.image} breadcrumbs={s.hero.breadcrumbs} breadcrumbsLabel={labels.home.breadcrumbs} action={s.hero.action} />
            <Section tone="page" pattern="ribbon-inner" className="lg:pt-20 lg:pb-10">
                <Container className="flex flex-col gap-22">
                    {/* Figma 547:4690 gives the statement a 192 px block. */}
                    <div className="lg:min-h-48">
                        <Statement>{s.statement}</Statement>
                    </div>
                    <div className="flex flex-col gap-10">
                        <SectionHeading title={s.index.title} description={s.index.description} split className="lg:items-center" descriptionClassName="lg:w-130" />
                        <SectorIndex sectors={s.index.sectors} label={labels.pages.sectorsLabel} />
                    </div>
                </Container>
                {s.marqueeRows.length > 0 && <LogoMarquee tone="transparent" className="pt-20 pb-10" label={labels.home.clients} rows={s.marqueeRows} pauseLabel={labels.home.pauseMarquee} />}
            </Section>
            {s.featured && <PhotoQuoteBand {...s.featured} />}
            {s.caseStories && s.caseStories.items.length > 0 && (
                <Section tone="ice" className="lg:py-20">
                    <Container className="flex flex-col gap-7">
                        <SectionHeading eyebrow={s.caseStories.eyebrow} title={s.caseStories.title} split action={s.caseStories.action} />
                        <ul className="grid gap-x-6 gap-y-8 sm:grid-cols-2 lg:grid-cols-4">
                            {s.caseStories.items.map((story) => (
                                <li key={story.href} className="min-w-0">
                                    <CaseStoryCard story={story} />
                                </li>
                            ))}
                        </ul>
                    </Container>
                </Section>
            )}
            <EstimatorBlock lang={lang} estimator={raw.estimator} testimonial={raw.testimonial} />
        </>
    );
}
