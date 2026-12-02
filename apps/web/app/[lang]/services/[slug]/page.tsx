import type { Metadata } from 'next';
import { notFound, permanentRedirect } from 'next/navigation';
import { endpoint } from '@repo/shared';
import { Container, PageHero, Section } from '@repo/design-system/layout';
import { Button } from '@repo/design-system/primitives';
import { textLangProps } from '@repo/design-system/lib';
import { CtaCards, FaqAccordion, MethodologyList, PhotoQuoteBand, Statement } from '@repo/design-system/sections';
import { ApiError, apiGet } from '@/src/lib/api/client';
import { tryGetPage } from '@/src/lib/api/pages';
import { tags } from '@/src/lib/api/endpoints';
import { EstimatorBlock } from '@/src/components/EstimatorBlock';
import { getLabels, isLang } from '@/src/lib/i18n/dictionaries';
import { buildMetadata } from '@/src/lib/seo/page-metadata';
import { localizeHref } from '@/src/mappers/href';
import { toPageSeo } from '@/src/mappers/seo';
import { servicePath, toServiceCards, toServiceDetailProps, toServicesProps, type ServiceDetailApi, type ServicesPageApi } from '@/src/mappers/services';
import { type WithEstimator } from '@/src/mappers/estimator';
import { JsonLd } from '@/src/components/JsonLd';
import { buildBreadcrumbJsonLd, buildFaqJsonLd, buildServiceJsonLd } from '@/src/lib/seo/json-ld';

type Props = { params: Promise<{ lang: string; slug: string }> };

const load = (slug: string, lang: 'ar' | 'en') => apiGet<ServiceDetailApi>(endpoint.services.getBySlug(slug), { lang, tags: [tags.service(slug), tags.services] });

// Rendered per request like every other page: the CSP nonce (proxy.ts) and APP_ENV are per request, which a prerendered page cannot carry.
export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: Props): Promise<Metadata> {
    const { lang, slug } = await params;
    if (!isLang(lang)) return {};
    const page = await load(slug, lang).catch(() => null);
    if (!page || page.redirectTo) return {};
    return buildMetadata({ lang, path: servicePath(slug), seo: toPageSeo(page.seo), fallbackTitle: page.title, fallbackDescription: page.summary });
}

/** Service details (Figma 448:41873). A moved slug answers with a permanent redirect (FR-003). */
export default async function ServicePage({ params }: Props) {
    const { lang, slug } = await params;
    if (!isLang(lang)) notFound();
    const labels = getLabels(lang);

    let api: ServiceDetailApi;
    try {
        api = await load(slug, lang);
    } catch (error) {
        if (error instanceof ApiError && error.isNotFound) notFound();
        throw error;
    }
    if (api.redirectTo) permanentRedirect(localizeHref(lang, servicePath(api.redirectTo)));

    const s = toServiceDetailProps(api, lang);
    const t = labels.services;
    // The estimator, the testimonial and the shared cards come with the services listing; without it the page still renders.
    const listing = await tryGetPage<ServicesPageApi & WithEstimator>(endpoint.pages.services, 'services', lang);
    // The partner quote band is saved with the services page.
    const quote = listing ? toServicesProps(listing, lang, labels.common.learnMore).quote : undefined;
    const cta = toServiceCards(listing?.shared, t, s.contactHref, lang, { hasFaqs: s.faqs.length > 0 });

    const breadcrumbs = [
        { label: labels.home.home, href: localizeHref(lang, '/') },
        { label: labels.home.servicesTabs, href: localizeHref(lang, '/services') },
        { label: s.title, href: localizeHref(lang, servicePath(slug)) },
    ];
    const breadcrumbJsonLd = buildBreadcrumbJsonLd({ items: breadcrumbs });
    const serviceJsonLd = buildServiceJsonLd({
        lang,
        slug,
        title: api.title,
        summary: api.summary,
        image: api.image?.src,
        audience: api.audience,
    });
    // Figma lists what the client receives and why us as two more rows of the methodology.
    const rows = [
        ...s.methodology,
        ...(s.deliverables.length > 0 ? [{ title: t.deliverables, body: s.deliverables.map((d) => (d.body ? `${d.title}: ${d.body}` : d.title)).join(' · ') }] : []),
        ...(s.whyUs ? [{ title: t.whyUs, body: s.whyUs }] : []),
    ];
    const faqJsonLd = api.faqs && api.faqs.length > 0 ? buildFaqJsonLd({ lang, items: api.faqs }) : null;

    return (
        <>
            <JsonLd data={[breadcrumbJsonLd, serviceJsonLd, faqJsonLd].filter(Boolean) as Record<string, unknown>[]} />
            <PageHero
                title={s.title}
                subtitle={s.subtitle}
                image={s.image}
                breadcrumbs={breadcrumbs}
                breadcrumbsLabel={labels.home.breadcrumbs}
                action={{ label: t.requestQuote, href: s.quoteHref }}
                textLang={s.textLang}
            />
            <Section tone="page" pattern="ribbon-inner" className="lg:py-20">
                <Container className="flex flex-col gap-12">
                    {s.textLang && <p className="rounded-cta bg-bg-surface-ice p-4 text-body-sm">{labels.common.translationFallback}</p>}
                    {/* Arabic-only text on an English page is marked so screen readers and the layout switch direction. */}
                    <div className="flex flex-col gap-12" {...textLangProps(s.textLang)}>
                        {s.statement && <Statement>{s.statement}</Statement>}
                        {/* Figma 448:41873: the question at the start of the line, the answer in the other half. */}
                        {s.audience && (
                            <div className="grid gap-4 lg:grid-cols-12 lg:gap-x-6">
                                <h2 className="text-body-lg font-bold text-text-heading lg:col-span-4">{t.audience}</h2>
                                <p className="text-h5 font-bold text-text-heading lg:col-span-6 lg:col-start-7">{s.audience}</p>
                            </div>
                        )}
                    </div>
                </Container>
            </Section>
            <Section tone="ice" rounded="both" className="lg:py-20">
                <Container className="flex flex-col gap-20">
                    {rows.length > 0 && (
                        <div {...textLangProps(s.textLang)}>
                            <MethodologyList title={t.methodology} rows={rows} />
                        </div>
                    )}
                    {s.sectors.length > 0 && (
                        <div className="flex flex-col gap-4" {...textLangProps(s.textLang)}>
                            <h2 className="text-h5 font-bold text-text-heading">{t.sectors}</h2>
                            <ul className="flex flex-wrap gap-3">
                                {s.sectors.map((sector) => (
                                    <li key={sector.id}>
                                        <Button href={sector.href} variant="secondary">{sector.title}</Button>
                                    </li>
                                ))}
                            </ul>
                        </div>
                    )}
                    <CtaCards title={cta.title} cards={cta.cards} />
                </Container>
            </Section>
            {s.faqs.length > 0 && (
                <Section tone="page" className="lg:py-20">
                    <Container>
                        {/* Figma 463:3590: the first question sits straight under the heading. */}
                        <FaqAccordion id="faq" title={cta.faqTitle} items={s.faqs} defaultOpenId={s.faqs[0]!.id} className="[&>div>div:first-child_button]:pt-0" />
                    </Container>
                </Section>
            )}
            {quote?.image && <PhotoQuoteBand title={quote.title} body={quote.body} action={quote.action} image={quote.image} />}
            <EstimatorBlock lang={lang} serviceId={api.id} estimator={listing?.estimator} testimonial={listing?.testimonial} />
        </>
    );
}
