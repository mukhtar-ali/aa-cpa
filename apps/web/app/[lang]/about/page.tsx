import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { endpoint } from '@repo/shared';
import { Container, PageHero, Section } from '@repo/design-system/layout';
import { Button, Heading, Text } from '@repo/design-system/primitives';
import { LogoMarquee, NumberedList, OfficeCard, PhotoQuoteBand, SignatorySection, Statement } from '@repo/design-system/sections';
import { getPage, tryGetPage } from '@/src/lib/api/pages';
import { getLabels, isLang } from '@/src/lib/i18n/dictionaries';
import { buildMetadata } from '@/src/lib/seo/page-metadata';
import { EstimatorBlock } from '@/src/components/EstimatorBlock';
import { type WithEstimator } from '@/src/mappers/estimator';
import { toAboutProps, type AboutApi } from '@/src/mappers/about';
import { toPageSeo } from '@/src/mappers/seo';
import { localizeHref } from '@/src/mappers/href';
import { JsonLd } from '@/src/components/JsonLd';
import { buildBreadcrumbJsonLd, buildOrganizationJsonLd } from '@/src/lib/seo/json-ld';

type Props = { params: Promise<{ lang: string }> };

// Rendered per request: CI builds the web app without an API, so a build-time prerender would fail. The API calls themselves are
// cached and revalidated by tag (`apiGet`), so this does not hit the API on every visit.
export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: Props): Promise<Metadata> {
    const { lang } = await params;
    if (!isLang(lang)) return {};
    const page = await tryGetPage<AboutApi & { seo?: unknown }>(endpoint.pages.about, 'about', lang);
    return buildMetadata({ lang, path: '/about', seo: toPageSeo(page?.seo), fallbackTitle: page?.hero.title ?? getLabels(lang).meta.about });
}

/** About (Figma 445:36452): hero, who we are, who signs your file, commitments, offices, partner quote. */
export default async function AboutPage({ params }: Props) {
    const { lang } = await params;
    if (!isLang(lang)) notFound();
    const labels = getLabels(lang);
    const raw = await getPage<AboutApi & WithEstimator>(endpoint.pages.about, 'about', lang);
    const a = toAboutProps(raw, lang, labels.home.viewOnMap);

    const breadcrumbs = [
        { label: labels.home.home, href: localizeHref(lang, '/') },
        { label: a.hero.title, href: localizeHref(lang, '/about') },
    ];
    const breadcrumbJsonLd = buildBreadcrumbJsonLd({ items: breadcrumbs });
    const orgJsonLd = buildOrganizationJsonLd({
        lang,
        offices: (raw.offices ?? []).map((o) => ({
            city: o.city,
            address: o.address,
            isHeadquarters: o.isHeadquarters,
            latitude: o.latitude,
            longitude: o.longitude,
        })),
    });

    return (
        <>
            <JsonLd data={[orgJsonLd, breadcrumbJsonLd].filter(Boolean) as Record<string, unknown>[]} />
            <PageHero title={a.hero.title} subtitle={a.hero.subtitle} image={a.hero.image} breadcrumbs={a.hero.breadcrumbs} breadcrumbsLabel={labels.home.breadcrumbs} action={a.hero.action} />
            <Section tone="page" pattern="ribbon" className="lg:pt-20 lg:pb-10">
                <Container className="flex flex-col gap-14">
                    <Statement>{a.intro.statement}</Statement>
                    {/* Figma 445:40169: the text at the start of the line, the two accreditation logos at its end. */}
                    <div className="flex flex-col gap-10 lg:flex-row lg:items-start lg:justify-between">
                        <div className="flex flex-col items-start gap-10 lg:max-w-188">
                            {/* Line breaks typed in the admin are kept. */}
                            <Text size="h5" weight="bold" tone="heading" className="whitespace-pre-line">{a.intro.body}</Text>
                            {a.intro.action && <Button href={a.intro.action.href} variant={a.intro.action.variant ?? 'primary'} className="px-5">{a.intro.action.label}</Button>}
                        </div>
                        {a.accreditations.length > 0 && (
                            <ul className="flex flex-wrap items-center gap-8 lg:-mt-2.5 lg:w-74 lg:flex-col lg:gap-16">
                                {a.accreditations.map((logo) => (
                                    <li key={logo.name}>
                                        <img loading="lazy" decoding="async" src={logo.image.src} alt={logo.name} width={logo.image.width} height={logo.image.height} className="max-h-36 w-auto max-w-59 object-contain mix-blend-multiply" />
                                    </li>
                                ))}
                            </ul>
                        )}
                    </div>
                </Container>
                {a.marqueeRows.length > 0 && <LogoMarquee tone="transparent" className="pt-16 pb-10" label={labels.home.clients} rows={a.marqueeRows} pauseLabel={labels.home.pauseMarquee} />}
            </Section>
            {a.signatory && <SignatorySection {...a.signatory} />}
            {a.commitments.items.length > 0 && (
                <Section tone="inverse" rounded="both" className="lg:py-20">
                    <Container className="flex flex-col gap-10">
                        <div className="flex flex-col gap-4">
                            <Heading level={2} tone="inverse">{a.commitments.title}</Heading>
                            {a.commitments.subtitle && <Text size="h5" weight="bold" tone="inverse">{a.commitments.subtitle}</Text>}
                        </div>
                        <NumberedList items={a.commitments.items} tone="inverse" locale={lang} />
                    </Container>
                </Section>
            )}
            {a.offices.items.length > 0 && (
                <Section tone="page" className="lg:py-20">
                    <Container className="flex flex-col gap-10">
                        {a.offices.title && <Heading level={2} tone="strong">{a.offices.title}</Heading>}
                        <ul className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                            {a.offices.items.map((office) => (
                                <li key={office.city} className="min-w-0">
                                    <OfficeCard office={office} variant="photo" />
                                </li>
                            ))}
                        </ul>
                    </Container>
                </Section>
            )}
            {a.quote?.image && <PhotoQuoteBand title={a.quote.title} body={a.quote.body} action={a.quote.action} image={a.quote.image} />}
            <EstimatorBlock lang={lang} estimator={raw.estimator} testimonial={raw.testimonial} />
        </>
    );
}
