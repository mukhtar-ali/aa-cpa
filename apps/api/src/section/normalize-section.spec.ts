import { SiteChromeSectionSchema } from '@repo/shared';
import { normalizeSectionData } from './normalize-section';

const ml = (ar: string, en: string) => ({ ar, en });

describe('normalizeSectionData', () => {
    const oldChrome = {
        utilityBar: { licenseText: ml('رخصة', 'Licence'), networkText: ml('شبكة', 'Network'), cityText: ml('الرياض', 'Riyadh') },
        navItems: [{ label: ml('الرئيسية', 'Home'), href: '/' }],
        headerCta: { label: ml('تواصل', 'Contact'), href: '/contact' },
        footerDescription: ml('وصف', 'About'),
        crNumber: '101',
        vatNumber: '300',
        copyright: ml('حقوق', 'Rights'),
        wordmarkText: ml('اسم', 'Name'),
        socials: [{ network: 'twitter', url: 'https://x.com' }],
        contactChannels: { phone: '+9661', email: 'a@b.sa', workingHours: ml('٩ - ٥', '9 - 5') },
    };

    it('maps the first seeded header and footer onto the editable shape', () => {
        const data = normalizeSectionData('site-chrome', oldChrome);
        expect(SiteChromeSectionSchema.safeParse(data).success).toBe(true);
        expect(data).toMatchObject({
            utility: { license: ml('رخصة', 'Licence'), phone: { value: '+9661' } },
            nav: [{ href: '/' }],
            footer: { registry: ['CR 101', 'VAT 300'], socials: [{ network: 'x', href: 'https://x.com' }] },
        });
        expect(data).not.toHaveProperty('utilityBar');
        // The stored object is not modified.
        expect(oldChrome).toHaveProperty('utilityBar');
    });

    it('maps the first seeded home page keys', () => {
        const data = normalizeSectionData('page-home', {
            hero: { title: ml('أ', 'A'), primaryCta: { label: ml('ب', 'B'), href: '/services' } },
            servicesBlock: { title: ml('ج', 'C') },
        });
        expect(data).toEqual({
            hero: { title: ml('أ', 'A'), actions: [{ label: ml('ب', 'B'), href: '/services', variant: 'primary' }] },
            services: { title: ml('ج', 'C') },
        });
    });

    it('leaves current data and other sections alone', () => {
        const chrome = normalizeSectionData('site-chrome', oldChrome);
        expect(normalizeSectionData('site-chrome', chrome)).toEqual(chrome);
        expect(normalizeSectionData('page-about', { hero: 1 })).toEqual({ hero: 1 });
        expect(normalizeSectionData('page-home', undefined)).toBeUndefined();
    });
});
