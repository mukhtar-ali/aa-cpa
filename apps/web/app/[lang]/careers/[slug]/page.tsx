import type { Metadata } from 'next';
import { notFound, permanentRedirect } from 'next/navigation';
import { endpoint } from '@repo/shared';
import { formatDate, markSanitizedHtml, textLangProps } from '@repo/design-system/lib';
import { Container, Section } from '@repo/design-system/layout';
import { Breadcrumbs, Button, Chip, Heading, MetaPill } from '@repo/design-system/primitives';
import { EmptyState, JobRow, JobSummaryCard, PerkTile, SectionHeading, ShareBox } from '@repo/design-system/sections';
import { ApplyForm } from '@/src/components/ApplyForm';
import { ShareTracker } from '@/src/components/ShareTracker';
import { ApiError, apiGet } from '@/src/lib/api/client';
import { tags } from '@/src/lib/api/endpoints';
import { getLabels, isLang, type Lang } from '@/src/lib/i18n/dictionaries';
import { buildMetadata, siteUrl } from '@/src/lib/seo/page-metadata';
import { tryGetPage } from '@/src/lib/api/pages';
import { toActionRef } from '@/src/mappers/actions';
import { jobPath, toJobDetailProps, type CareersPageApi, type JobDetailApi } from '@/src/mappers/careers';
import { localizeHref } from '@/src/mappers/href';
import { toPageSeo } from '@/src/mappers/seo';
import { JsonLd } from '@/src/components/JsonLd';
import { buildBreadcrumbJsonLd, buildJobPostingJsonLd } from '@/src/lib/seo/json-ld';

type Props = { params: Promise<{ lang: string; slug: string }> };

export const dynamic = 'force-dynamic';

const load = (slug: string, lang: Lang) => apiGet<JobDetailApi>(endpoint.jobs.getBySlug(slug), { lang, tags: [tags.job(slug), tags.jobs] });

export async function generateMetadata({ params }: Props): Promise<Metadata> {
    const { lang, slug } = await params;
    if (!isLang(lang)) return {};
    const job = await load(slug, lang).catch(() => null);
    if (!job || job.redirectTo) return {};
    const meta = buildMetadata({ lang, path: jobPath(slug), seo: toPageSeo(job.seo), fallbackTitle: job.title, fallbackDescription: job.summary });
    return job.isOpen === false ? { ...meta, robots: { index: false, follow: true } } : meta;
}

/** Job details (Figma 514:3194): summary, lists, benefits, application form, similar jobs; a closed job shows the closed state instead of the form. */
export default async function JobPage({ params }: Props) {
    const { lang, slug } = await params;
    if (!isLang(lang)) notFound();
    const labels = getLabels(lang);
    const t = labels.careers;

    let api: JobDetailApi;
    try {
        api = await load(slug, lang);
    } catch (error) {
        if (error instanceof ApiError && error.isNotFound) notFound();
        throw error;
    }
    if (api.redirectTo) permanentRedirect(localizeHref(lang, jobPath(api.redirectTo)));
    const j = toJobDetailProps(api, lang);
    const longDate = (iso: string) => formatDate(iso, lang, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
    const url = `${siteUrl()}/${lang}${jobPath(slug)}`;
    const shareLabels = { copyLink: labels.articles.copyLink, whatsapp: labels.articles.whatsapp, linkedin: labels.articles.linkedin, x: labels.articles.x, copy: labels.articles.copy, copied: labels.articles.copied, copyFailed: labels.articles.copyFailed };
    const networks = { [shareLabels.copyLink]: 'copy', [shareLabels.whatsapp]: 'whatsapp', [shareLabels.linkedin]: 'linkedin', [shareLabels.x]: 'x' } as const;
    // The question card is saved with the careers page; without it the job still renders.
    const question = (await tryGetPage<CareersPageApi>(endpoint.pages.careers, 'careers', lang))?.jobSidebarQuestionCard;
    const questionAction = question && toActionRef(question.action, lang);

    const breadcrumbs = [
        { label: labels.home.home, href: localizeHref(lang, '/') },
        { label: t.backToJobs, href: localizeHref(lang, '/careers') },
        { label: j.title, href: localizeHref(lang, jobPath(slug)) },
    ];
    const share = (variant: 'inline' | 'side') => (
        <ShareTracker networks={{ ...networks }}>
            <ShareBox variant={variant} hideTitle url={url} title={t.shareTitle} description={variant === 'side' ? t.shareBody : undefined} shareText={j.title} labels={shareLabels} />
        </ShareTracker>
    );
    const breadcrumbJsonLd = buildBreadcrumbJsonLd({ items: breadcrumbs });
    const jobJsonLd = buildJobPostingJsonLd({
        lang,
        slug,
        title: api.title,
        summary: api.summary,
        bodyHtml: api.body,
        postedAt: api.postedAt,
        closesAt: api.closesAt,
        contract: api.contract,
        city: api.city,
    });

    return (
        <>
            <JsonLd data={[breadcrumbJsonLd, jobJsonLd].filter(Boolean) as Record<string, unknown>[]} />
            {/* Figma 514:3194: a light header, then the description beside a column of three cards. */}
            <Section tone="page" spacing="sm" className="pt-10 pb-0">
                <Container className="flex flex-col items-start gap-5">
                    <Breadcrumbs label={labels.home.breadcrumbs} items={breadcrumbs} />
                    {api.department && <Chip className="border-bg-inverse bg-bg-inverse text-text-inverse">{api.department}</Chip>}
                    <Heading level={1} {...textLangProps(j.textLang)}>{j.title}</Heading>
                    {j.lead && <p className="sr-only" {...textLangProps(j.textLang)}>{j.lead}</p>}
                    <div className="flex w-full flex-wrap items-center justify-between gap-6">
                        <ul className="flex flex-wrap gap-2.5">
                            {api.city && <li><MetaPill icon="location">{api.city}</MetaPill></li>}
                            {api.contract && <li><MetaPill icon="contract">{api.contract}</MetaPill></li>}
                            {api.experience && <li><MetaPill icon="experience">{api.experience}</MetaPill></li>}
                            {api.postedAt && <li><MetaPill icon="date">{`${t.published} ${longDate(api.postedAt)}`}</MetaPill></li>}
                        </ul>
                        <div className="flex flex-wrap items-center gap-4">
                            {share('inline')}
                            {j.isOpen && <Button href="#apply">{t.applyNow}</Button>}
                        </div>
                    </div>
                </Container>
            </Section>
            <Section tone="page" spacing="none" className="pt-12 pb-25">
                <Container className="grid items-start gap-6 lg:grid-cols-[1fr_22.75rem]">
                    <div className="flex min-w-0 flex-col gap-8 rounded-section border border-solid border-border-subtle bg-bg-surface p-6 lg:p-11.75">
                        {j.textLang && <p className="rounded-cta bg-bg-surface-ice p-4 text-body-sm">{labels.common.translationFallback}</p>}
                        {/* Arabic-only text on an English page is marked so screen readers and the layout switch direction. */}
                        <div className="flex flex-col gap-8" {...textLangProps(j.textLang)}>
                            {j.bodyHtml && (
                                <div className="flex flex-col gap-3.5">
                                    {/* A description that brings its own heading needs no second one. */}
                                    {!/^\s*<h[1-6]/i.test(j.bodyHtml) && <Heading level={2} size="h4">{t.about}</Heading>}
                                    <div className="ds-prose [&>p:first-child]:text-body-md! [&>h2]:mt-0! [&>h2]:text-h4!" dangerouslySetInnerHTML={{ __html: markSanitizedHtml(j.bodyHtml) }} />
                                </div>
                            )}
                            {([[t.responsibilities, j.responsibilities], [t.requirements, j.requirements]] as const).map(([heading, items]) =>
                                items.length > 0 ? (
                                    <div key={heading} className="flex flex-col gap-3.5">
                                        <Heading level={2} size="h4">{heading}</Heading>
                                        {/* The wrapper carries the prose class: its list styles apply to lists inside it. */}
                                        <div className="ds-prose [&_li]:font-normal [&_ul]:gap-2.5">
                                            <ul>{items.map((item) => <li key={item}>{item}</li>)}</ul>
                                        </div>
                                    </div>
                                ) : null,
                            )}
                            {j.benefits.length > 0 && (
                                <div className="flex flex-col gap-3.5">
                                    <Heading level={2} size="h4">{t.benefits}</Heading>
                                    <ul className="grid gap-4 md:grid-cols-2">
                                        {j.benefits.map((benefit) => (
                                            <li key={benefit.title} className="grid">
                                                <PerkTile perk={benefit} />
                                            </li>
                                        ))}
                                    </ul>
                                </div>
                            )}
                        </div>
                    </div>
                    <aside className="flex min-w-0 flex-col gap-6">
                        <JobSummaryCard
                            job={j.summary}
                            title={t.summaryTitle}
                            locale={lang}
                            action={j.isOpen ? { label: t.applyNow, href: '#apply' } : undefined}
                            labels={{ department: t.department, city: t.city, contract: t.contract, experience: t.experience, duration: t.duration, postedAt: t.postedAt, closesAt: t.closes }}
                        />
                        {share('side')}
                        {question && questionAction && (
                            <div className="relative flex flex-col gap-1.5 rounded-cta bg-bg-surface-ice p-6">
                                <h2 className="text-body-lg font-bold text-text-heading">
                                    {/* Figma draws no button: the whole card is the link the admin saved. */}
                                    <a href={questionAction.href} className="after:absolute after:inset-0">
                                        {question.title}
                                    </a>
                                </h2>
                                <p className="text-body-sm text-text-body">{question.body}</p>
                            </div>
                        )}
                    </aside>
                </Container>
            </Section>
            <Section tone="ice" rounded="both" className="lg:py-20">
                <Container>
                    {j.isOpen ? (
                        <ApplyForm lang={lang} slug={slug} department={api.department} labels={t} formLabels={labels.contactForm} />
                    ) : (
                        <div className="flex flex-col items-start gap-6">
                            <EmptyState title={t.closedTitle} body={t.closedBody} />
                            <Button href={localizeHref(lang, '/careers')}>{t.backToJobs}</Button>
                        </div>
                    )}
                </Container>
            </Section>
            {j.similar.length > 0 && (
                <Section tone="page" className="lg:py-20">
                    <Container className="flex flex-col gap-10">
                        <div className="flex flex-wrap items-end justify-between gap-6">
                            <SectionHeading eyebrow={t.similarEyebrow} title={t.similar} />
                            <Button href={localizeHref(lang, '/careers')}>{t.viewAllJobs}</Button>
                        </div>
                        <ul className="flex flex-col gap-4">
                            {j.similar.map((job) => (
                                <li key={job.id}>
                                    <JobRow job={job} detailsLabel={t.viewDetails} />
                                </li>
                            ))}
                        </ul>
                    </Container>
                </Section>
            )}
        </>
    );
}
