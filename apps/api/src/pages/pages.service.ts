import { Injectable, NotFoundException } from '@nestjs/common';
import { publishedNow } from '@/common/visibility';
import { PrismaService } from '@/prisma/prisma.service';
import { readPreviewDraft } from '@/preview/preview-draft.read';
import { localize, localizeText } from '@/common/localize';
import { sanitizeRichText } from '@/common/sanitize-html.util';
import { toImageRef } from '@/common/image-field.util';
import { ServiceMapper } from '@/service/service.mapper';
import { SectorMapper } from '@/sector/sector.mapper';
import { NewsMapper } from '@/news/helpers/news.mapper';
import { JobMapper } from '@/careers/helpers/job.mapper';
import { ReferenceMapper } from '@/reference/reference.mapper';
import { customEnv } from '@/config/custom-env';
import { normalizeSectionData } from '@/section/normalize-section';
import { findPageSeo } from '@/seo/page-seo';
import { humanCheckSiteKey, readSpamSettings } from '@/common/human-check';

const DEFAULT_IMAGE_REF = {
    src: '/uploads/placeholder.webp',
    alt: '',
    width: 1200,
    height: 800,
};

/** The site map, used until the header menu is saved in the admin. */
const DEFAULT_NAV = [
    { label: { ar: 'الرئيسية', en: 'Home' }, href: '/' },
    { label: { ar: 'من نحن', en: 'About' }, href: '/about' },
    { label: { ar: 'خدماتنا', en: 'Services' }, href: '/services' },
    { label: { ar: 'القطاعات', en: 'Sectors' }, href: '/sectors' },
    { label: { ar: 'المقالات', en: 'Articles' }, href: '/articles' },
    { label: { ar: 'الوظائف', en: 'Careers' }, href: '/careers' },
    { label: { ar: 'تواصل معنا', en: 'Contact' }, href: '/contact' },
];

const VALID_LEGAL_KEYS = ['privacy', 'terms', 'accessibility'] as const;

@Injectable()
export class PagesService {
    constructor(private readonly prisma: PrismaService) {}

    /** Fallback copy in the requested language: content that was never entered must not put Arabic on an English page. */
    private pick(lang: string, ar: string, en: string): string {
        return lang === 'en' ? en : ar;
    }

    /** A missing image becomes the decorative placeholder (empty alt, so no text is drawn over the layout). */
    private img(val: unknown, lang: string) {
        const ref = toImageRef(val as any, lang as any);
        return ref && ref.src ? ref : { ...DEFAULT_IMAGE_REF };
    }

    private action(val: any, lang: string, defaultLabel = this.pick(lang, 'تواصل معنا', 'Contact Us'), defaultHref = '/contact') {
        if (!val || typeof val !== 'object') {
            return { label: defaultLabel, href: defaultHref, variant: 'primary' as const };
        }
        return {
            label: localizeText(val.label, lang, defaultLabel),
            href: typeof val.href === 'string' && val.href ? val.href : defaultHref,
            ...(val.variant ? { variant: val.variant } : {}),
        };
    }

    private hero(rawHero: any, lang: string, defaultTitle: string) {
        const title = localizeText(rawHero?.title, lang, defaultTitle);
        const subtitle = localizeText(rawHero?.subtitle, lang);
        return {
            title,
            ...(subtitle ? { subtitle } : {}),
            image: this.img(rawHero?.image, lang),
        };
    }

    /** The figure card on the home service photos, shown only when both its label and figure were entered. */
    private highlight(raw: any, lang: string) {
        const label = localizeText(raw?.label, lang);
        const value = localizeText(raw?.value, lang);
        if (!label || !value) return undefined;
        const note = localizeText(raw.note, lang);
        return { label, value, ...(note ? { note } : {}) };
    }

    /** A card with a button, or nothing when it has no title in either language. */
    private card(raw: any, lang: string) {
        const title = localizeText(raw?.title, lang);
        if (!title) return undefined;
        return { title, body: localizeText(raw.body, lang), action: this.action(raw.action, lang) };
    }

    /** The texts and cards every service page shows. Only what was entered; the web app has its own wording for the rest. */
    private serviceShared(raw: any, lang: string) {
        const faqTitle = localizeText(raw.faqTitle, lang);
        const notSureTitle = localizeText(raw.notSureTitle, lang);
        const expert = this.card(raw.ctaCards?.expert, lang);
        const faq = this.card(raw.ctaCards?.faq, lang);
        return {
            ...(faqTitle ? { faqTitle } : {}),
            ...(notSureTitle ? { notSureTitle } : {}),
            ...(expert || faq ? { ctaCards: { ...(expert ? { expert } : {}), ...(faq ? { faq } : {}) } } : {}),
        };
    }

    /** One figure with its caption and the units around it, in the requested language. */
    private stat(raw: any, lang: string, value: unknown, label: string) {
        const prefix = localizeText(raw.prefix, lang);
        const suffix = localizeText(raw.suffix, lang);
        return { value, ...(prefix ? { prefix } : {}), ...(suffix ? { suffix } : {}), label };
    }

    /** The careers team block; its quote, figures and photos appear only when entered. */
    private team(raw: any, lang: string) {
        const quoteText = localizeText(raw.quote?.text, lang);
        const stats = Array.isArray(raw.stats) ? raw.stats : [];
        const photos = (Array.isArray(raw.photos) ? raw.photos : []).filter((photo: any) => photo?.url || photo?.src);
        return {
            eyebrow: localizeText(raw.eyebrow, lang, this.pick(lang, 'فريقنا', 'Our team')),
            title: localizeText(raw.title, lang, this.pick(lang, 'بيئة مهنية محفزة', 'A place to grow')),
            ...(raw.accent ? { accent: localizeText(raw.accent, lang) } : {}),
            body: localizeText(raw.body, lang, this.pick(lang, 'ندعم التطور المهني المستمر', 'We support continuous professional development')),
            ...(raw.image ? { image: this.img(raw.image, lang) } : {}),
            ...(quoteText
                ? {
                      quote: {
                          text: quoteText,
                          name: localizeText(raw.quote.name, lang),
                          role: localizeText(raw.quote.role, lang),
                          ...(raw.quote.avatar ? { avatar: this.img(raw.quote.avatar, lang) } : {}),
                      },
                  }
                : {}),
            ...(stats.length ? { stats: stats.map((s: any) => this.stat(s, lang, s.value, localizeText(s.label, lang))) } : {}),
            ...(photos.length ? { photos: photos.map((photo: any) => this.img(photo, lang)) } : {}),
        };
    }

    /**
     * The page's SEO fields in one language, flat, as the web app reads them. A language with no text stays empty (the web app
     * then uses its own title in that language) instead of borrowing the Arabic one.
     */
    private async getSeo(pageKey: string, lang: string) {
        const row = await findPageSeo(this.prisma, pageKey).catch(() => null);
        const content = row?.content as any;
        const text = (value: any): string =>
            typeof value === 'string' ? value : typeof value?.[lang] === 'string' ? value[lang].trim() : '';
        const ogImage = typeof content?.ogImage === 'string' ? content.ogImage : content?.ogImage?.url;
        return {
            pageKey,
            title: text(content?.title),
            description: text(content?.description),
            keywords: text(content?.keywords),
            ...(content?.canonicalUrl ? { canonicalUrl: String(content.canonicalUrl) } : {}),
            ...(ogImage ? { ogImage: String(ogImage) } : {}),
            ...(content?.noindex ? { noindex: true } : {}),
        };
    }

    private async getSectionData(type: string): Promise<any> {
        const draft = await readPreviewDraft(this.prisma, type);
        const stored = draft === undefined ? (await this.prisma.section.findUnique({ where: { type } }))?.data : draft;
        return normalizeSectionData<Record<string, any>>(type, stored ?? {});
    }

    private async getPublicEstimator(lang: string) {
        const data = await this.getSectionData('estimator-config');
        if (!data || Object.keys(data).length === 0) return null;
        const allowDraft = Boolean(customEnv.ESTIMATOR_ALLOW_DRAFT);
        if (data.status !== 'approved' && !allowDraft) {
            return null;
        }
        return {
            currency: data.currency || 'SAR',
            disclaimer: localizeText(data.disclaimer, lang, this.pick(lang, 'تقدير استرشادي فقط', 'Indicative estimate only')),
            questions: Array.isArray(data.questions)
                ? data.questions.map((q: any) => ({
                      id: String(q.id ?? ''),
                      title: localizeText(q.title, lang),
                      ...(q.subtitle ? { subtitle: localizeText(q.subtitle, lang) } : {}),
                      type: q.type || 'select',
                      options: Array.isArray(q.options)
                          ? q.options.map((o: any) => ({
                                id: String(o.id ?? o.value ?? ''),
                                label: localizeText(o.label, lang),
                                value: o.value ?? o.id ?? '',
                            }))
                          : [],
                  }))
                : [],
            ...(data.labels ? { labels: localize(data.labels, lang as any) } : {}),
        };
    }

    private async getTestimonialsForPlacement(placement: string, lang: string) {
        const rows = await this.prisma.testimonial.findMany({
            where: { isPublished: true, isDeleted: false },
            orderBy: { order: 'asc' },
        });
        const matched = rows.filter((r: any) => {
            const p = Array.isArray(r.placement) ? r.placement : [];
            return p.length === 0 || p.includes(placement);
        });
        return matched.map((r: any) => ReferenceMapper.testimonialToWeb(r, lang as any));
    }

    async getSiteChrome(lang: string) {
        const [raw, services, offices, spamSettings] = await Promise.all([
            this.getSectionData('site-chrome'),
            this.prisma.service.findMany({
                where: { ...publishedNow() },
                orderBy: { order: 'asc' },
                include: { translations: true },
            }),
            this.prisma.office.findMany({
                where: { isPublished: true, isDeleted: false },
                orderBy: { order: 'asc' },
            }),
            readSpamSettings(this.prisma),
        ]);
        const siteKey = humanCheckSiteKey(spamSettings);

        const utilityRaw = raw.utility || raw.utilityBar || {};
        const phoneRaw = utilityRaw.phone || (Array.isArray(raw.contactChannels) ? raw.contactChannels[0] : null) || {};
        const navRaw = Array.isArray(raw.nav)
            ? raw.nav
            : Array.isArray(raw.navItems)
              ? raw.navItems
              : DEFAULT_NAV;

        const socialsRaw = Array.isArray(raw.footer?.socials)
            ? raw.footer.socials
            : Array.isArray(raw.socials)
              ? raw.socials
              : [];

        const contactsRaw = Array.isArray(raw.footer?.contacts)
            ? raw.footer.contacts
            : Array.isArray(raw.contactChannels)
              ? raw.contactChannels
              : [];

        const serviceLinks = services.map((s: any) => {
            const summary = ServiceMapper.toSummaryWeb(s, lang);
            return {
                label: summary.title,
                href: summary.href || `/${lang}/services/${summary.slug}`,
            };
        });

        const quoteServices = services.map((s: any) => {
            const summary = ServiceMapper.toSummaryWeb(s, lang);
            return { id: summary.id, slug: summary.slug, title: summary.title };
        });

        const navLinks = navRaw.map((item: any) => ({
            label: localizeText(item.label, lang, this.pick(lang, 'الرابط', 'Link')),
            href: item.href || '/',
        }));

        const registryList: string[] = Array.isArray(raw.footer?.registry)
            ? raw.footer.registry.map((entry: unknown) => localizeText(entry, lang)).filter(Boolean)
            : raw.registryNumbers
              ? Object.values(raw.registryNumbers).filter((v): v is string => typeof v === 'string')
              : [];

        return {
            logo: {
                href: '/',
                label: localizeText(raw.wordmark || raw.footer?.wordmark, lang, 'عبدالرحمن الشبيبشيري للاستشارات المهنية'),
            },
            utility: {
                license: localizeText(utilityRaw.license || utilityRaw.licence, lang, this.pick(lang, 'ترخيص مهني رقم 522', 'SOCPA licence No. 522')),
                network: localizeText(utilityRaw.network, lang, this.pick(lang, 'عضو مستقل في شبكة دولية', 'Independent member of an international network')),
                city: localizeText(utilityRaw.city, lang, this.pick(lang, 'الرياض، المملكة العربية السعودية', 'Riyadh, Saudi Arabia')),
                phone: {
                    type: 'phone' as const,
                    label: localizeText(phoneRaw.label, lang, this.pick(lang, 'الهاتف', 'Phone')),
                    value: phoneRaw.value || '+966110000000',
                    ...(phoneRaw.href ? { href: phoneRaw.href } : {}),
                },
            },
            nav: navLinks,
            cta: this.action(raw.headerCta || raw.cta, lang, this.pick(lang, 'تواصل معنا', 'Contact Us'), '/contact'),
            quoteServices,
            ...(siteKey ? { humanCheck: { siteKey } } : {}),
            // the switch to the other language: its short name ("EN", as in Figma) or its own name, and the same-site root of that language. The web app swaps in
            // the current path (LocaleToggleLink), so this href is only the no-JavaScript fallback.
            localeSwitch: {
                current: (lang === 'en' ? 'en' : 'ar') as 'ar' | 'en',
                label: lang === 'en' ? 'العربية' : 'EN',
                href: `/${lang === 'en' ? 'ar' : 'en'}`,
            },
            footer: {
                description: localizeText(
                    raw.footer?.description || raw.footerDescription,
                    lang,
                    this.pick(lang, 'مكتب محاسبة قانونية ومراجعة واستشارات زكوية وضريبية', 'Audit, zakat and tax advisory firm'),
                ),
                socials: socialsRaw.map((s: any) => ({
                    network: (['linkedin', 'x', 'instagram', 'whatsapp'].includes(s.network)
                        ? s.network
                        : 'linkedin') as 'linkedin' | 'x' | 'instagram' | 'whatsapp',
                    href: s.href || s.url || 'https://linkedin.com',
                    label: localizeText(s.label, lang, s.network || 'LinkedIn'),
                })),
                columns: [
                    {
                        title: lang === 'en' ? 'Quick Links' : 'روابط سريعة',
                        links: navLinks,
                    },
                    {
                        title: lang === 'en' ? 'Services' : 'خدماتنا',
                        links: serviceLinks,
                    },
                    // The third footer column of the design: each office, leading to the contact page and its map.
                    ...(offices.length
                        ? [
                              {
                                  title: lang === 'en' ? 'Our offices' : 'مكاتبنا',
                                  links: offices.map((o: any) => ({ label: localizeText(o.city, lang), href: '/contact' })),
                              },
                          ]
                        : []),
                ],
                contacts: contactsRaw.map((c: any) => ({
                    type: (['phone', 'email', 'whatsapp', 'hours'].includes(c.type)
                        ? c.type
                        : 'phone') as 'phone' | 'email' | 'whatsapp' | 'hours',
                    label: localizeText(c.label, lang, this.pick(lang, 'تواصل', 'Contact')),
                    value: localizeText(c.value, lang, ''),
                    ...(c.href ? { href: c.href } : {}),
                })),
                legal: {
                    copyright: localizeText(
                        raw.footer?.copyright || raw.copyright,
                        lang,
                        this.pick(lang, 'جميع الحقوق محفوظة', 'All rights reserved'),
                    ),
                    registry: registryList,
                    links: [
                        { label: lang === 'en' ? 'Privacy Policy' : 'سياسة الخصوصية', href: `/${lang}/privacy` },
                        { label: lang === 'en' ? 'Terms of Use' : 'شروط الاستخدام', href: `/${lang}/terms` },
                        { label: lang === 'en' ? 'Accessibility' : 'إمكانية الوصول', href: `/${lang}/accessibility` },
                    ],
                },
                wordmark: localizeText(raw.wordmark || raw.footer?.wordmark, lang, 'عبدالرحمن الشبيبشيري للاستشارات المهنية'),
                offices: offices.map((o: any) => ReferenceMapper.officeToWeb(o, lang as any)),
            },
        };
    }

    async getHomePage(lang: string) {
        const [seo, raw, services, articles, credentials, clientLogos, testimonials, estimator] =
            await Promise.all([
                this.getSeo('home', lang),
                this.getSectionData('page-home'),
                this.prisma.service.findMany({
                    where: { ...publishedNow() },
                    orderBy: { order: 'asc' },
                    include: { translations: true },
                }),
                this.prisma.news.findMany({
                    where: { ...publishedNow() },
                    orderBy: { publishedAt: 'desc' },
                    take: 4,
                    include: {
                        translations: true,
                        category: true,
                        author: true,
                        sectors: { include: { sector: { include: { translations: true } } } },
                        services: { include: { service: { include: { translations: true } } } },
                    },
                }),
                this.prisma.credential.findMany({
                    where: { isPublished: true, isDeleted: false },
                    orderBy: { order: 'asc' },
                }),
                this.prisma.clientLogo.findMany({
                    where: { isPublished: true, isDeleted: false },
                    orderBy: { order: 'asc' },
                }),
                this.getTestimonialsForPlacement('home', lang),
                this.getPublicEstimator(lang),
            ]);

        const heroActions = Array.isArray(raw.hero?.actions) && raw.hero.actions.length > 0
            ? raw.hero.actions.map((a: any) => this.action(a, lang))
            : [this.action(null, lang, this.pick(lang, 'اطلب عرض سعر', 'Request a quote'), '#quote')];

        const pillars = Array.isArray(raw.reasons?.pillars)
            ? raw.reasons.pillars.map((p: any) => ({
                  icon: p.icon || 'shield-check',
                  title: localizeText(p.title, lang, this.pick(lang, 'ميزة', 'Highlight')),
                  body: localizeText(p.body, lang, this.pick(lang, 'وصف الميزة', 'Details')),
              }))
            : [];

        const stats = Array.isArray(raw.reasons?.stats)
            ? raw.reasons.stats.map((s: any) => this.stat(s, lang, s.value ?? '+20', localizeText(s.label, lang, this.pick(lang, 'خبرة', 'Experience'))))
            : [];

        const steps = Array.isArray(raw.process?.steps)
            ? raw.process.steps.map((st: any, idx: number) => ({
                  index: st.index ?? idx + 1,
                  title: localizeText(st.title, lang, this.pick(lang, 'خطوة', 'Step')),
                  body: localizeText(st.body, lang, this.pick(lang, 'تفاصيل الخطوة', 'Details')),
              }))
            : [];

        const cardLabel = localizeText(raw.services?.ctaLabel, lang);
        const opensQuote = raw.services?.ctaTarget === 'quote';
        const highlight = this.highlight(raw.services?.highlight, lang);
        const serviceItems = services.map((s: any) => {
            const summary = ServiceMapper.toSummaryWeb(s, lang);
            return {
                ...summary,
                ...(cardLabel ? { ctaLabel: cardLabel } : {}),
                // `#quote:<slug>` opens the quote popup on the website with that service chosen.
                ...(opensQuote ? { href: `#quote:${summary.slug}`, detailsHref: summary.href ?? `/services/${summary.slug}` } : {}),
                ...(highlight ? { highlight } : {}),
            };
        });
        const articleItems = articles.map((a: any) => NewsMapper.toSummaryWeb(a, lang as any));
        const logoRow1 = clientLogos
            .filter((l: any) => (l.row ?? 1) === 1)
            .map((l: any) => ReferenceMapper.clientLogoToWeb(l));
        const logoRow2 = clientLogos
            .filter((l: any) => l.row === 2)
            .map((l: any) => ReferenceMapper.clientLogoToWeb(l));

        const estimatorBlockRaw = raw.estimatorBlock || raw.estimator || {};
        const newsBlockRaw = raw.newsBlock || raw.news || {};

        return {
            seo,
            hero: {
                title: localizeText(raw.hero?.title, lang, this.pick(lang, 'مكتب محاسبة ومراجعة قانونية', 'Certified accounting and audit firm')),
                ...(raw.hero?.accent ? { accent: localizeText(raw.hero.accent, lang) } : {}),
                body: localizeText(raw.hero?.body, lang, this.pick(lang, 'نقدم خدمات المراجعة والزكاة والضرائب', 'Audit, zakat and tax services')),
                actions: heroActions,
                image: this.img(raw.hero?.image, lang),
            },
            gap: {
                statement: localizeText(raw.gap?.statement, lang, this.pick(lang, 'نسد الفجوة بين الأرقام والقرار', 'Closing the gap between numbers and decisions')),
                eyebrow: localizeText(raw.gap?.eyebrow, lang, this.pick(lang, 'رؤيتنا المهنية', 'Our perspective')),
                body: localizeText(raw.gap?.body, lang, this.pick(lang, 'نراجع القوائم المالية بدقة وشفافية', 'We audit financial statements with rigour and transparency')),
                ...(Array.isArray(raw.gap?.images)
                    ? { images: raw.gap.images.map((im: any) => this.img(im, lang)) }
                    : {}),
            },
            clients: {
                rows: [logoRow1, logoRow2],
            },
            services: {
                eyebrow: localizeText(raw.services?.eyebrow, lang, this.pick(lang, 'خدماتنا المهنية', 'Our professional services')),
                title: localizeText(raw.services?.title, lang, this.pick(lang, 'حلول متكاملة', 'Integrated solutions')),
                ...(raw.services?.accent ? { accent: localizeText(raw.services.accent, lang) } : {}),
                intro: localizeText(raw.services?.intro, lang, this.pick(lang, 'نقدم خدمات المراجعة والزكاة والاستشارات', 'Audit, zakat and advisory services')),
                ctaLabel: localizeText(raw.services?.ctaLabel, lang, this.pick(lang, 'استكشف الخدمة', 'Explore the service')),
                items: serviceItems,
            },
            reasons: {
                title: localizeText(raw.reasons?.title, lang, this.pick(lang, 'لماذا يختارنا العملاء', 'Why clients choose us')),
                description: localizeText(raw.reasons?.description, lang, this.pick(lang, 'التزام كامل بالمعايير المهنية', 'Full commitment to professional standards')),
                ...(raw.reasons?.action ? { action: this.action(raw.reasons.action, lang) } : {}),
                pillars,
                ...(raw.reasons?.image ? { image: this.img(raw.reasons.image, lang) } : {}),
                stats,
            },
            credentials: {
                title: localizeText(raw.credentials?.title, lang, this.pick(lang, 'الاعتمادات والتراخيص المهنية', 'Credentials and professional licences')),
                ...(raw.credentials?.description
                    ? { description: localizeText(raw.credentials.description, lang) }
                    : {}),
                logos: credentials.map((c: any) => ReferenceMapper.credentialToWeb(c, lang as any)),
            },
            process: {
                eyebrow: localizeText(raw.process?.eyebrow, lang, this.pick(lang, 'منهجية العمل', 'How we work')),
                title: localizeText(raw.process?.title, lang, this.pick(lang, 'خطوات واضحة', 'Clear steps')),
                ...(raw.process?.accent ? { accent: localizeText(raw.process.accent, lang) } : {}),
                description: localizeText(raw.process?.description, lang, this.pick(lang, 'نعمل وفق منهجية معتمدة', 'We follow an established methodology')),
                steps,
            },
            partnerQuote: {
                title: localizeText(raw.partnerQuote?.title, lang, this.pick(lang, 'كلمة الشريك المدير', 'A word from the managing partner')),
                body: localizeText(raw.partnerQuote?.body, lang, this.pick(lang, 'نلتزم بأعلى معايير الجودة المهنية', 'We hold ourselves to the highest professional standards')),
                ...(raw.partnerQuote?.action
                    ? { action: this.action(raw.partnerQuote.action, lang) }
                    : {}),
                ...(raw.partnerQuote?.image
                    ? { image: this.img(raw.partnerQuote.image, lang) }
                    : {}),
            },
            newsBlock: {
                eyebrow: localizeText(newsBlockRaw.eyebrow, lang, this.pick(lang, 'المدونة المهنية', 'Insights')),
                title: localizeText(newsBlockRaw.title, lang, this.pick(lang, 'أحدث المقالات والإصدارات', 'Latest articles')),
                ...(newsBlockRaw.action ? { action: this.action(newsBlockRaw.action, lang) } : {}),
            },
            news: articleItems,
            estimatorBlock: {
                title: localizeText(estimatorBlockRaw.title, lang, this.pick(lang, 'حاسبة الأتعاب التقديرية', 'Fee estimator')),
                body: localizeText(estimatorBlockRaw.body, lang, this.pick(lang, 'احصل على تقدير استرشادي فوري', 'Get an instant indicative estimate')),
            },
            estimator,
            testimonials,
            testimonial: testimonials[0] ?? null,
        };
    }

    async getAboutPage(lang: string) {
        const [seo, raw, credentials, clientLogos, offices, testimonials, estimator] =
            await Promise.all([
                this.getSeo('about', lang),
                this.getSectionData('page-about'),
                this.prisma.credential.findMany({
                    where: { isPublished: true, isDeleted: false },
                    orderBy: { order: 'asc' },
                }),
                this.prisma.clientLogo.findMany({
                    where: { isPublished: true, isDeleted: false },
                    orderBy: { order: 'asc' },
                }),
                this.prisma.office.findMany({
                    where: { isPublished: true, isDeleted: false },
                    orderBy: { order: 'asc' },
                }),
                this.getTestimonialsForPlacement('about', lang),
                this.getPublicEstimator(lang),
            ]);

        const sigRaw = raw.signatoryBlock || raw.signatory;
        const commitmentsItems = Array.isArray(raw.commitments?.items)
            ? raw.commitments.items.map((item: any) => ({
                  title: localizeText(item.title, lang, this.pick(lang, 'التزام', 'Commitment')),
                  body: localizeText(item.body, lang, this.pick(lang, 'تفاصيل الالتزام', 'Details')),
              }))
            : [];

        return {
            seo,
            hero: this.hero(raw.hero, lang, this.pick(lang, 'عن المكتب', 'About the firm')),
            statement: localizeText(raw.statement, lang, this.pick(lang, 'خبرة مهنية راسخة في المحاسبة والمراجعة', 'Established expertise in accounting and audit')),
            licenceBody: localizeText(raw.licenceBody, lang, this.pick(lang, 'مرخصون من الهيئة السعودية للمراجعين والمحاسبين', 'Licensed by the Saudi Organization for Chartered and Professional Accountants')),
            ...(raw.action ? { action: this.action(raw.action, lang) } : {}),
            ...(sigRaw
                ? {
                      signatoryBlock: {
                          eyebrow: localizeText(sigRaw.eyebrow, lang, this.pick(lang, 'الشريك المدير', 'Managing partner')),
                          title: localizeText(sigRaw.title, lang, 'عبدالرحمن الشبيبشيري للاستشارات المهنية'),
                          ...(sigRaw.accent ? { accent: localizeText(sigRaw.accent, lang) } : {}),
                          paragraphs: Array.isArray(sigRaw.paragraphs)
                              ? sigRaw.paragraphs.map((p: any) => localizeText(p, lang))
                              : [],
                          ...(sigRaw.action ? { action: this.action(sigRaw.action, lang) } : {}),
                          ...(sigRaw.image ? { image: this.img(sigRaw.image, lang) } : {}),
                          ...(sigRaw.caption ? { caption: localizeText(sigRaw.caption, lang) } : {}),
                      },
                  }
                : {}),
            commitments: {
                title: localizeText(raw.commitments?.title, lang, this.pick(lang, 'التزاماتنا المهنية', 'Our professional commitments')),
                ...(raw.commitments?.subtitle
                    ? { subtitle: localizeText(raw.commitments.subtitle, lang) }
                    : {}),
                items: commitmentsItems,
            },
            officesTitle: localizeText(raw.officesTitle, lang, this.pick(lang, 'مكاتبنا في المملكة', 'Our offices in the Kingdom')),
            ...(raw.partnerQuote
                ? {
                      partnerQuote: {
                          title: localizeText(raw.partnerQuote.title, lang),
                          body: localizeText(raw.partnerQuote.body, lang),
                          ...(raw.partnerQuote.action
                              ? { action: this.action(raw.partnerQuote.action, lang) }
                              : {}),
                          ...(raw.partnerQuote.image
                              ? { image: this.img(raw.partnerQuote.image, lang) }
                              : {}),
                      },
                  }
                : {}),
            credentials: credentials.map((c: any) => ReferenceMapper.credentialToWeb(c, lang as any)),
            clients: clientLogos.map((l: any) => ReferenceMapper.clientLogoToWeb(l)),
            offices: offices.map((o: any) => ReferenceMapper.officeToWeb(o, lang as any)),
            testimonial: testimonials[0] ?? null,
            estimator,
        };
    }

    async getServicesPage(lang: string) {
        const [seo, raw, shared, services, testimonials, estimator] = await Promise.all([
            this.getSeo('services', lang),
            this.getSectionData('page-services'),
            this.getSectionData('service-shared'),
            this.prisma.service.findMany({
                where: { ...publishedNow() },
                orderBy: { order: 'asc' },
                include: { translations: true },
            }),
            this.getTestimonialsForPlacement('services', lang),
            this.getPublicEstimator(lang),
        ]);

        return {
            seo,
            hero: this.hero(raw.hero, lang, this.pick(lang, 'خدماتنا المهنية', 'Our professional services')),
            statement: localizeText(raw.statement, lang, this.pick(lang, 'نقدم حزمة متكاملة من الخدمات المهنية', 'A complete range of professional services')),
            items: services.map((s: any) => ServiceMapper.toSummaryWeb(s, lang)),
            shared: this.serviceShared(shared, lang),
            ...(raw.partnerQuote
                ? {
                      partnerQuote: {
                          title: localizeText(raw.partnerQuote.title, lang),
                          body: localizeText(raw.partnerQuote.body, lang),
                          ...(raw.partnerQuote.action
                              ? { action: this.action(raw.partnerQuote.action, lang) }
                              : {}),
                          ...(raw.partnerQuote.image
                              ? { image: this.img(raw.partnerQuote.image, lang) }
                              : {}),
                      },
                  }
                : {}),
            testimonial: testimonials[0] ?? null,
            estimator,
        };
    }

    /** `previewSlug`: the one sector a verified preview token names; it is listed even if it is a draft (FR-042). */
    async getSectorsPage(lang: string, previewSlug?: string) {
        const [seo, raw, sectors, clientLogos, caseStoryArticles, testimonials, estimator] = await Promise.all([
            this.getSeo('sectors', lang),
            this.getSectionData('page-sectors'),
            this.prisma.sector.findMany({
                where: previewSlug
                    ? { OR: [publishedNow(), { slug: previewSlug, isDeleted: false }] }
                    : { ...publishedNow() },
                orderBy: { order: 'asc' },
                include: {
                    translations: true,
                    _count: {
                        select: {
                            articles: { where: { article: { ...publishedNow() } } },
                        },
                    },
                },
            }),
            this.prisma.clientLogo.findMany({
                where: { isPublished: true, isDeleted: false },
                orderBy: { order: 'asc' },
            }),
            this.prisma.news.findMany({
                where: {
                    ...publishedNow(),
                    category: { isCaseStory: true },
                },
                orderBy: { publishedAt: 'desc' },
                take: 4,
                include: {
                    translations: true,
                    category: true,
                    author: true,
                    sectors: { include: { sector: { include: { translations: true } } } },
                    services: { include: { service: { include: { translations: true } } } },
                },
            }),
            this.getTestimonialsForPlacement('sectors', lang),
            this.getPublicEstimator(lang),
        ]);

        const sectorItems = sectors.map((s: any) => SectorMapper.toSummaryWeb(s, lang));
        const featuredSector = sectorItems.find((s: any) => s.featured) ?? null;

        return {
            seo,
            hero: this.hero(raw.hero, lang, this.pick(lang, 'القطاعات التي نخدمها', 'Sectors we serve')),
            statement: localizeText(raw.statement, lang, this.pick(lang, 'خبرة قطاعية متعمقة', 'Deep sector expertise')),
            indexTitle: localizeText(raw.indexTitle, lang, this.pick(lang, 'القطاعات الاقتصادية', 'Sectors')),
            indexDescription: localizeText(raw.indexDescription, lang, this.pick(lang, 'نواكب متطلبات مختلف القطاعات', 'We keep pace with the needs of each sector')),
            items: sectorItems,
            featuredBand: featuredSector,
            clients: clientLogos.map((l: any) => ReferenceMapper.clientLogoToWeb(l)),
            caseStories: {
                eyebrow: localizeText(raw.caseStories?.eyebrow, lang, this.pick(lang, 'قصص نجاح', 'Case stories')),
                title: localizeText(raw.caseStories?.title, lang, this.pick(lang, 'تجارب واقعية مع عملائنا', 'Real engagements with our clients')),
                ...(raw.caseStories?.action
                    ? { action: this.action(raw.caseStories.action, lang) }
                    : {}),
                items: caseStoryArticles.map((a: any) => NewsMapper.toSummaryWeb(a, lang as any)),
            },
            testimonial: testimonials[0] ?? null,
            estimator,
        };
    }

    async getArticlesPage(
        lang: string,
        query: { category?: string; sector?: string; page?: number; pageSize?: number } = {},
    ) {
        const page = Number(query.page) > 0 ? Number(query.page) : 1;
        // Two rows of four cards (Figma 473:36031).
        const pageSize = Number(query.pageSize) > 0 ? Number(query.pageSize) : 8;

        const where: any = {
            ...publishedNow(),
            ...(query.category ? { category: { slug: query.category } } : {}),
            ...(query.sector ? { sectors: { some: { sector: { slug: query.sector } } } } : {}),
        };

        const [seo, raw, featuredRows, categories, articleRows, total, testimonials, estimator] =
            await Promise.all([
                this.getSeo('articles', lang),
                this.getSectionData('page-articles'),
                this.prisma.news.findMany({
                    where: { ...publishedNow(), isFeatured: true },
                    orderBy: { publishedAt: 'desc' },
                    // One large article and four beside it (Figma 473:36031).
                    take: 5,
                    include: {
                        translations: true,
                        category: true,
                        author: true,
                        sectors: { include: { sector: { include: { translations: true } } } },
                        services: { include: { service: { include: { translations: true } } } },
                    },
                }),
                this.prisma.articleCategory.findMany({
                    orderBy: { order: 'asc' },
                }),
                this.prisma.news.findMany({
                    where,
                    orderBy: { publishedAt: 'desc' },
                    skip: (page - 1) * pageSize,
                    take: pageSize,
                    include: {
                        translations: true,
                        category: true,
                        author: true,
                        sectors: { include: { sector: { include: { translations: true } } } },
                        services: { include: { service: { include: { translations: true } } } },
                    },
                }),
                this.prisma.news.count({ where }),
                this.getTestimonialsForPlacement('articles', lang),
                this.getPublicEstimator(lang),
            ]);

        return {
            seo,
            hero: this.hero(raw.hero, lang, this.pick(lang, 'المدونة والمقالات المهنية', 'Insights and articles')),
            featuredTitle: localizeText(raw.featuredTitle, lang, this.pick(lang, 'مقالات مختارة', 'Featured articles')),
            listEyebrow: localizeText(raw.listEyebrow, lang, this.pick(lang, 'الإصدارات المهنية', 'Publications')),
            listTitle: localizeText(raw.listTitle, lang, this.pick(lang, 'جميع المقالات', 'All articles')),
            featured: featuredRows.map((a: any) => NewsMapper.toSummaryWeb(a, lang as any)),
            categories: categories.map((c: any) => ({
                id: c.id,
                slug: c.slug,
                name: localizeText(c.name, lang),
                isCaseStory: Boolean(c.isCaseStory),
            })),
            items: articleRows.map((a: any) => NewsMapper.toSummaryWeb(a, lang as any)),
            pagination: { page, pageSize, total, totalPages: Math.max(1, Math.ceil(total / pageSize)) },
            testimonial: testimonials[0] ?? null,
            estimator,
        };
    }

    async getCareersPage(lang: string, query: { department?: string } = {}) {
        const now = new Date();
        const jobWhere: any = {
            ...publishedNow(now),
            OR: [{ closesAt: null }, { closesAt: { gt: now } }],
            ...(query.department ? { department: { slug: query.department } } : {}),
        };

        const [seo, raw, departments, jobs] = await Promise.all([
            this.getSeo('careers', lang),
            this.getSectionData('page-careers'),
            this.prisma.jobDepartment.findMany({
                orderBy: { order: 'asc' },
            }),
            this.prisma.job.findMany({
                where: jobWhere,
                orderBy: { order: 'asc' },
                include: {
                    translations: true,
                    department: true,
                    office: true,
                },
            }),
        ]);

        const perksItems = Array.isArray(raw.perks?.items)
            ? raw.perks.items.map((p: any) => ({
                  ...(p.icon ? { icon: p.icon } : {}),
                  title: localizeText(p.title, lang, this.pick(lang, 'ميزة', 'Highlight')),
                  body: localizeText(p.body, lang, this.pick(lang, 'وصف الميزة', 'Details')),
              }))
            : [];

        const hiringSteps = Array.isArray(raw.hiringSteps?.steps)
            ? raw.hiringSteps.steps.map((st: any) => ({
                  title: localizeText(st.title, lang, this.pick(lang, 'خطوة التوظيف', 'Hiring step')),
                  body: localizeText(st.body, lang, this.pick(lang, 'وصف الخطوة', 'Details')),
              }))
            : [];

        const questionCard = this.card(raw.jobSidebarQuestionCard, lang);

        return {
            seo,
            hero: this.hero(raw.hero, lang, this.pick(lang, 'انضم إلى فريقنا المهني', 'Join our team')),
            ...(questionCard ? { jobSidebarQuestionCard: questionCard } : {}),
            perks: {
                eyebrow: localizeText(raw.perks?.eyebrow, lang, this.pick(lang, 'بيئة العمل', 'Working here')),
                title: localizeText(raw.perks?.title, lang, this.pick(lang, 'مزايا العمل معنا', 'Why work with us')),
                items: perksItems,
            },
            ...(raw.team ? { team: this.team(raw.team, lang) } : {}),
            jobsEyebrow: localizeText(raw.jobsEyebrow, lang, this.pick(lang, 'الفرص المتاحة', 'Open roles')),
            jobsTitle: localizeText(raw.jobsTitle, lang, this.pick(lang, 'الوظائف الشاغرة', 'Current openings')),
            departments: departments.map((d: any) => ({
                id: d.id,
                slug: d.slug,
                name: localizeText(d.name, lang),
            })),
            items: jobs.map((j: any) => JobMapper.toSummaryWeb(j, lang as any)),
            hiringSteps: {
                eyebrow: localizeText(raw.hiringSteps?.eyebrow, lang, this.pick(lang, 'رحلة التوظيف', 'Hiring process')),
                title: localizeText(raw.hiringSteps?.title, lang, this.pick(lang, 'خطوات الانضمام', 'How to join')),
                steps: hiringSteps,
            },
        };
    }

    async getContactPage(lang: string) {
        const [seo, raw, offices, faqs, services] = await Promise.all([
            this.getSeo('contact', lang),
            this.getSectionData('page-contact'),
            this.prisma.office.findMany({
                where: { isPublished: true, isDeleted: false },
                orderBy: { order: 'asc' },
            }),
            this.prisma.faqItem.findMany({
                where: { isPublished: true, isDeleted: false, scope: 'contact' },
                orderBy: { order: 'asc' },
            }),
            this.prisma.service.findMany({
                where: { ...publishedNow() },
                orderBy: { order: 'asc' },
                include: { translations: true },
            }),
        ]);

        const officeItems = offices.map((o: any) => ReferenceMapper.officeToWeb(o, lang as any));
        const faqItems = faqs.map((f: any) => ReferenceMapper.faqToWeb(f, lang as any));
        const serviceOptions = services.map((s: any) => {
            const summary = ServiceMapper.toSummaryWeb(s, lang);
            return { id: summary.id, slug: summary.slug, title: summary.title };
        });

        return {
            seo,
            hero: this.hero(raw.hero, lang, this.pick(lang, 'تواصل معنا', 'Contact Us')),
            intro: {
                eyebrow: localizeText(raw.intro?.eyebrow, lang, this.pick(lang, 'قنوات التواصل', 'Get in touch')),
                title: localizeText(raw.intro?.title, lang, this.pick(lang, 'نسعد بخدمتكم', 'We are glad to help')),
                body: localizeText(raw.intro?.body, lang, this.pick(lang, 'فريقنا جاهز للرد على استفساراتكم المهنية', 'Our team is ready to answer your questions')),
            },
            form: {
                title: localizeText(raw.form?.title, lang, this.pick(lang, 'أرسل استفسارك', 'Send your inquiry')),
                subtitle: localizeText(raw.form?.subtitle, lang, this.pick(lang, 'سنقوم بالرد خلال يوم عمل واحد', 'We reply within one business day')),
                successTitle: localizeText(raw.form?.successTitle, lang, this.pick(lang, 'تم استلام طلبكم بنجاح', 'Your inquiry has been received')),
                successBody: localizeText(raw.form?.successBody, lang, this.pick(lang, 'سيتواصل معكم فريقنا المختص قريباً', 'Our team will contact you shortly')),
            },
            offices: {
                eyebrow: localizeText(raw.offices?.eyebrow, lang, this.pick(lang, 'فروعنا', 'Our offices')),
                title: localizeText(raw.offices?.title, lang, this.pick(lang, 'مكاتبنا في المملكة', 'Our offices in the Kingdom')),
                ...(raw.offices?.mapImage
                    ? { mapImage: this.img(raw.offices.mapImage, lang) }
                    : {}),
                items: officeItems,
            },
            faq: {
                eyebrow: localizeText(raw.faq?.eyebrow, lang, this.pick(lang, 'الأسئلة الشائعة', 'Frequently asked questions')),
                title: localizeText(raw.faq?.title, lang, this.pick(lang, 'إجابات سريعة', 'Quick answers')),
                items: faqItems,
            },
            serviceOptions,
        };
    }

    async getLegalPage(key: string, lang: string) {
        if (!VALID_LEGAL_KEYS.includes(key as any)) {
            throw new NotFoundException(`Legal page not found: ${key}`);
        }

        const [seo, raw] = await Promise.all([
            this.getSeo(key, lang),
            this.getSectionData(`legal-${key}`),
        ]);

        const summary = Array.isArray(raw.summary)
            ? raw.summary.map((item: any) => localizeText(item, lang))
            : [];

        const sections = Array.isArray(raw.sections)
            ? raw.sections.map((sec: any, idx: number) => ({
                  id: String(sec.id || `sec-${idx + 1}`),
                  title: localizeText(sec.title, lang, this.pick(lang, 'بند', 'Section')),
                  // Legal bodies are rendered as HTML on the public site and the generic section editor does not sanitize them.
                  body: sanitizeRichText(localizeText(sec.body, lang, '')),
              }))
            : [];

        const pdfUrl = localizeText(raw.pdfUrl, lang);

        return {
            seo,
            version: String(raw.version || '1.0'),
            updatedAt: String(raw.updatedAt || '2026-11-18'),
            hero: {
                title: localizeText(raw.hero?.title, lang, this.pick(lang, 'السياسات القانونية', 'Legal policies')),
                ...(raw.hero?.subtitle ? { subtitle: localizeText(raw.hero.subtitle, lang) } : {}),
                // The header photo is optional: without one the header stays plain.
                ...(raw.hero?.image?.url || raw.hero?.image?.src ? { image: this.img(raw.hero.image, lang) } : {}),
            },
            summary,
            sections,
            ...(pdfUrl ? { pdfUrl } : {}),
            ...(raw.questionCard
                ? {
                      questionCard: {
                          title: localizeText(raw.questionCard.title, lang),
                          body: localizeText(raw.questionCard.body, lang),
                          action: this.action(raw.questionCard.action, lang),
                      },
                  }
                : {}),
        };
    }
}
