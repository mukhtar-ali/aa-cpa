import { describe, expect, it } from '@jest/globals';
import {
    getSectionSchema,
    hasSectionSchema,
    validateSectionData,
} from './section-registry';

describe('section-registry', () => {
    const registeredTypes = [
        'site-chrome',
        'page-home',
        'page-about',
        'page-services',
        'service-shared',
        'page-sectors',
        'page-articles',
        'page-careers',
        'page-contact',
        'legal-privacy',
        'legal-terms',
        'legal-accessibility',
        'estimator-config',
        'notification-settings',
        'spam-settings',
    ];

    it.each(registeredTypes)('has schema registered for %s', (type) => {
        expect(hasSectionSchema(type)).toBe(true);
        expect(getSectionSchema(type)).toBeDefined();
    });

    it('returns false for unknown section type', () => {
        expect(hasSectionSchema('non-existent-type')).toBe(false);
        expect(getSectionSchema('non-existent-type')).toBeUndefined();
    });

    it('validates spam-settings successfully with valid payload', () => {
        const validSpam = {
            turnstileEnabled: true,
            turnstileSiteKey: '0x4AAAAAA',
            minFillSeconds: 5,
        };
        const result = validateSectionData('spam-settings', validSpam);
        expect(result.turnstileEnabled).toBe(true);
        expect(result.minFillSeconds).toBe(5);
    });

    it('rejects spam-settings when invalid type provided', () => {
        const invalidSpam = {
            turnstileEnabled: 'not-a-boolean',
            minFillSeconds: -1,
        };
        expect(() => validateSectionData('spam-settings', invalidSpam)).toThrow();
    });

    it('validates notification-settings with valid email inboxes', () => {
        const validNotification = {
            defaultInbox: 'leads@example.com',
            serviceRecipients: { audit: ['audit@example.com'] },
            careersInbox: 'hr@example.com',
            retentionMonths: 12,
        };
        const result = validateSectionData('notification-settings', validNotification);
        expect(result.defaultInbox).toBe('leads@example.com');
    });

    it('rejects notification-settings when email is invalid', () => {
        const invalidNotification = {
            defaultInbox: 'not-an-email',
            serviceRecipients: {},
            careersInbox: 'hr@example.com',
            retentionMonths: 12,
        };
        expect(() => validateSectionData('notification-settings', invalidNotification)).toThrow();
    });

    it('rejects legal-privacy if version or title is missing', () => {
        const invalidLegal = {
            version: '',
            updatedAt: '2026-01-01',
        };
        expect(() => validateSectionData('legal-privacy', invalidLegal)).toThrow();
    });

    it('throws when validating an unknown section type', () => {
        expect(() => validateSectionData('unknown-section', {})).toThrow(
            "No schema registered for section type 'unknown-section'",
        );
    });

    // ADM-25: a link typed in the admin ends up in href on the public site.
    describe('links in saved sections', () => {
        const text = (en: string) => ({ ar: 'نص', en });
        const chrome = (): any => ({
            utility: { license: text('L'), network: text('N'), city: text('C'), phone: { label: text('Call'), value: '+966500000000' } },
            nav: [
                { label: text('Home'), href: '/' },
                { label: text('About'), href: '/about' },
                { label: text('Services'), href: '/services' },
                { label: text('Careers'), href: '/careers' },
                { label: text('Contact'), href: '/contact' },
            ],
            headerCta: { label: text('Contact us'), href: '/contact' },
            footer: {
                description: text('d'),
                copyright: text('c'),
                registry: [],
                socials: [{ network: 'linkedin', label: text('LinkedIn'), href: 'https://linkedin.com/company/x' }],
                contacts: [{ type: 'phone', label: text('Phone'), value: '+966500000000', href: 'tel:+966500000000' }],
            },
        });

        it('accepts ordinary header and footer links', () => {
            expect(() => validateSectionData('site-chrome', chrome())).not.toThrow();
        });

        it.each(['javascript:alert(1)', ' JavaScript:alert(1)', 'data:text/html,x', 'vbscript:x'])(
            'refuses %j in a header menu link and names the field',
            (href) => {
                const data = chrome();
                data.nav[1].href = href;
                const failure = (() => {
                    try {
                        validateSectionData('site-chrome', data);
                    } catch (error: any) {
                        return error;
                    }
                })();
                expect(failure?.getResponse().errors).toEqual([expect.objectContaining({ field: 'nav.1.href' })]);
            },
        );

        it('refuses it in the header button and footer links too', () => {
            const data = chrome();
            data.headerCta.href = 'javascript:alert(1)';
            data.footer.socials[0].href = 'data:text/html,x';
            const failure = (() => {
                try {
                    validateSectionData('site-chrome', data);
                } catch (error: any) {
                    return error;
                }
            })();
            expect(failure.getResponse().errors.map((e: any) => e.field).sort()).toEqual(['footer.socials.0.href', 'headerCta.href']);
        });

        it('still accepts paths, anchors, http(s), mailto and tel', () => {
            const data = chrome();
            const links = ['/about', '#quote', 'https://example.com/x', 'mailto:a@b.sa', 'tel:+966500000000'];
            links.forEach((href, i) => { data.nav[i % data.nav.length].href = href; });
            expect(() => validateSectionData('site-chrome', data)).not.toThrow();
        });
    });
});
