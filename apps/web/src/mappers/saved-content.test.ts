import { describe, expect, it } from 'vitest';
import { toCareersProps, toJobDetailProps, type CareersPageApi, type JobDetailApi } from './careers';
import { toSectorsProps, type SectorsPageApi } from './sectors';
import { toServiceCards } from './services';

const picture = { src: '/p.webp', alt: 'P', width: 10, height: 10 };

const sectors: SectorsPageApi = {
    hero: { title: 'T' },
    statement: 's',
    indexTitle: 'i',
    indexDescription: 'd',
    featuredBand: { slug: 'contracting', bandTitle: 'Figures banks understand', bandBody: 'Body', bandCtaLabel: 'Explore', bandImage: picture },
    caseStories: {
        eyebrow: 'e',
        title: 't',
        items: [
            { id: '1', title: 'Story', category: 'Stories', sector: 'Retail', excerpt: 'VAT', date: '2026-06-01', image: picture, href: '/en/articles/story' },
            { id: '2', title: 'Plain', category: 'Stories', service: 'Audit', date: '2026-06-01', image: picture, href: '/en/articles/plain' },
        ],
    },
};

describe('featured sector and case stories', () => {
    it('builds the band, linking to that sector’s articles', () => {
        const { featured } = toSectorsProps(sectors, 'en', 'Read the story');
        expect(featured).toMatchObject({ title: 'Figures banks understand', body: 'Body', action: { label: 'Explore', href: '/en/articles?sector=contracting' }, image: { src: '/p.webp' } });
    });

    it('has no band without a band title, and no button without a label', () => {
        expect(toSectorsProps({ ...sectors, featuredBand: { slug: 'x' } }, 'en').featured).toBeUndefined();
        expect(toSectorsProps({ ...sectors, featuredBand: null }, 'en').featured).toBeUndefined();
        expect(toSectorsProps({ ...sectors, featuredBand: { slug: 'x', bandTitle: 'T' } }, 'en').featured?.action).toBeUndefined();
    });

    it('names the sector and the service line on each story card', () => {
        const [first, second] = toSectorsProps(sectors, 'en', 'Read the story').caseStories!.items;
        expect(first).toMatchObject({ sector: 'Retail', service: 'VAT', ctaLabel: 'Read the story', href: '/en/articles/story' });
        // No sector linked and no summary line: the category and the linked service stand in.
        expect(second).toMatchObject({ sector: 'Stories', service: 'Audit' });
    });
});

describe('careers content', () => {
    const api: CareersPageApi = {
        hero: { title: 'T' },
        perks: { eyebrow: 'e', title: 't', items: [] },
        team: { eyebrow: 'e', title: 't', body: 'b', quote: { text: 'q', name: 'Sarah', role: 'Auditor', avatar: picture }, stats: [{ value: '92%', label: 'retention' }], photos: [picture] },
        jobsEyebrow: 'e',
        jobsTitle: 't',
    };

    it('passes the team quote, figures and photos to the page', () => {
        const { team } = toCareersProps(api, 'en');
        expect(team?.quote).toMatchObject({ text: 'q', name: 'Sarah', role: 'Auditor', avatar: { src: '/p.webp', alt: '' } });
        expect(team?.stats).toEqual([{ value: '92%', label: 'retention' }]);
        expect(team?.photos).toEqual([expect.objectContaining({ src: '/p.webp', decorative: true })]);
    });

    it('leaves empty job facts out of the summary', () => {
        const job = { id: '1', slug: 'a', title: 'A', department: 'Audit', city: '', contract: 'Full time', experience: '', body: '', responsibilities: [], requirements: [], isOpen: true } as JobDetailApi;
        expect(toJobDetailProps(job, 'en').facts.map(([key]) => key)).toEqual(['department', 'contract']);
    });
});

describe('cards on service pages', () => {
    const wording = { faqHeading: 'Questions', notSure: 'Not sure?', faqTitle: 'FAQ card', faqBody: 'FAQ body', faqCta: 'See questions', expertTitle: 'Expert card', expertBody: 'Expert body', expertCta: 'Talk' };
    const contact = '/en/contact?service=audit';

    it('uses the built-in wording when nothing was saved', () => {
        const cards = toServiceCards(undefined, wording, contact, 'en');
        expect(cards.faqTitle).toBe('Questions');
        expect(cards.title).toBe('Not sure?');
        expect(cards.cards.map((c) => [c.title, c.action.href])).toEqual([
            ['Expert card', contact],
            ['FAQ card', '#faq'],
        ]);
    });

    it('uses the saved texts, keeping the chosen service on a link to the contact page', () => {
        const saved = {
            faqTitle: 'Your questions',
            notSureTitle: 'Unsure?',
            ctaCards: {
                faq: { title: 'Explore', body: 'Scroll', action: { label: 'Open', href: '#faq' } },
                expert: { title: 'Talk to us', body: 'Share', action: { label: 'Contact', href: '/contact' } },
            },
        };
        const cards = toServiceCards(saved, wording, contact, 'en');
        expect(cards).toMatchObject({ faqTitle: 'Your questions', title: 'Unsure?' });
        expect(cards.cards[0]).toMatchObject({ title: 'Talk to us', tone: 'dark', action: { label: 'Contact', href: contact } });
        const elsewhere = toServiceCards({ ctaCards: { expert: { ...saved.ctaCards.expert, action: { label: 'Book', href: '/about' } } } }, wording, contact, 'en');
        expect(elsewhere.cards[0].action.href).toBe('/en/about');
    });

    it('omits the FAQ card when the service has no FAQs', () => {
        const cards = toServiceCards(undefined, wording, contact, 'en', { hasFaqs: false });
        expect(cards.cards).toHaveLength(1);
        expect(cards.cards.some((c) => c.action.href === '#faq')).toBe(false);
    });
});
