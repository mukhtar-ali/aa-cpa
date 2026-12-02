import type { ActionRef, FaqItem, ImageRef, MethodologyRow, ServiceSummary } from '@repo/design-system/types';
import type { Lang } from '@/src/lib/i18n/dictionaries';
import { toActionRef } from './actions';
import { toPageHero, type HeroApi } from './hero';
import { localizeHref, quotePath } from './href';
import { arabicFallback } from './text-lang';
import { toImageRef, type ImageLike } from './image';

type Act = Parameters<typeof toActionRef>[0];

interface ServiceApi {
    id: string;
    slug: string;
    title: string;
    summary: string;
    image?: ImageLike;
    href?: string;
    ctaLabel?: string;
    highlight?: ServiceSummary['highlight'];
    isFallback?: boolean;
}

interface CardApi {
    title: string;
    body: string;
    action: Act;
}

/** What the editor saved for every service page; each part may be missing. */
export interface ServiceSharedApi {
    faqTitle?: string;
    notSureTitle?: string;
    ctaCards?: { expert?: CardApi; faq?: CardApi };
}

export interface ServicesPageApi {
    hero: HeroApi;
    statement: string;
    items?: ServiceApi[];
    shared?: ServiceSharedApi;
    partnerQuote?: { title: string; body: string; action?: Act; image?: ImageLike };
}

export interface ServiceDetailApi extends ServiceApi {
    heroSubtitle?: string;
    statement?: string;
    audience?: string;
    whyUs?: string;
    methodology: { title: string; body: string }[];
    deliverables: { title: string; body?: string }[];
    sectors?: { id: string; slug: string; title: string }[];
    faqs?: FaqItem[];
    redirectTo?: string;
    seo?: unknown;
}

/** Path of a service page without the locale. */
export const servicePath = (slug: string) => `/services/${slug}`;

export function toServiceSummary(s: ServiceApi, lang: Lang, fallbackCta: string): ServiceSummary {
    return {
        id: s.id,
        title: s.title,
        summary: s.summary,
        image: toImageRef(s.image),
        href: localizeHref(lang, s.href ?? servicePath(s.slug)),
        ctaLabel: s.ctaLabel ?? fallbackCta,
        highlight: s.highlight,
        ...arabicFallback(s, lang),
    };
}

export function toServicesProps(api: ServicesPageApi, lang: Lang, fallbackCta: string) {
    return {
        hero: toPageHero(api.hero, lang),
        statement: api.statement,
        services: (api.items ?? []).map((s) => toServiceSummary(s, lang, fallbackCta)),
        quote: api.partnerQuote && { title: api.partnerQuote.title, body: api.partnerQuote.body, action: api.partnerQuote.action ? (toActionRef(api.partnerQuote.action, lang) as ActionRef) : undefined, image: toImageRef(api.partnerQuote.image) as ImageRef | undefined },
    };
}

/** Contact CTA carrying the service so the form can preselect it (`?service=`, FR-003). */
export const contactHref = (lang: Lang, slug: string) => localizeHref(lang, `/contact?service=${encodeURIComponent(slug)}`);

interface CardWording {
    faqHeading: string;
    notSure: string;
    faqTitle: string;
    faqBody: string;
    faqCta: string;
    expertTitle: string;
    expertBody: string;
    expertCta: string;
}

/**
 * The questions heading and the two cards of a service page: the saved text where there is one, else the site's own wording.
 * A card that points at the contact page keeps the service preselected there.
 */
export function toServiceCards(
    shared: ServiceSharedApi | undefined,
    wording: CardWording,
    contact: string,
    lang: Lang,
    options?: { hasFaqs?: boolean },
) {
    const action = (saved: CardApi | undefined, fallback: ActionRef): ActionRef => {
        if (!saved) return fallback;
        const link = toActionRef(saved.action, lang);
        return link.href === localizeHref(lang, '/contact') ? { ...link, href: contact } : link;
    };
    const faq = shared?.ctaCards?.faq;
    const expert = shared?.ctaCards?.expert;
    const hasFaqs = options?.hasFaqs ?? true;
    const expertCard = {
        icon: 'message' as const,
        title: expert?.title || wording.expertTitle,
        body: expert?.body || wording.expertBody,
        action: action(expert, { label: wording.expertCta, href: contact }),
        tone: 'dark' as const,
    };
    const faqCard = {
        icon: 'help' as const,
        title: faq?.title || wording.faqTitle,
        body: faq?.body || wording.faqBody,
        action: action(faq, { label: wording.faqCta, href: '#faq' }),
    };
    return {
        faqTitle: shared?.faqTitle || wording.faqHeading,
        title: shared?.notSureTitle || wording.notSure,
        cards: hasFaqs ? [expertCard, faqCard] : [expertCard],
    };
}

export function toServiceDetailProps(api: ServiceDetailApi, lang: Lang) {
    const methodology: MethodologyRow[] = api.methodology.map((m) => ({ title: m.title, body: m.body }));
    return {
        title: api.title,
        subtitle: api.heroSubtitle ?? api.summary,
        image: toImageRef(api.image, { decorative: true }),
        statement: api.statement,
        audience: api.audience,
        whyUs: api.whyUs,
        methodology,
        deliverables: api.deliverables,
        sectors: (api.sectors ?? []).map((s) => ({ ...s, href: localizeHref(lang, `/sectors#${s.slug}`) })),
        faqs: api.faqs ?? [],
        contactHref: contactHref(lang, api.slug),
        /** Opens the quote popup with this service chosen. */
        quoteHref: localizeHref(lang, quotePath(api.slug)),
        isFallback: Boolean(api.isFallback),
        ...arabicFallback(api, lang),
    };
}
