import type { SiteChromeWeb } from '@repo/shared';
import type { ActionRef, ContactChannel, FooterColumn, LinkRef, NavItem } from '@repo/design-system/types';
import type { Lang } from '@/src/lib/i18n/dictionaries';
import { localizeHref } from './href';

export interface ChromeProps {
    logo: { href: string; label: string };
    utility: { license: string; network: string; city: string; phone: ContactChannel };
    nav: NavItem[];
    cta: ActionRef;
    localeSwitch?: { current: Lang; label: string; href: string };
    footer: {
        description: string;
        socials: SiteChromeWeb['footer']['socials'];
        columns: FooterColumn[];
        contacts: ContactChannel[];
        legal: { copyright: string; registry: string[]; links: LinkRef[] };
        backToTopLabel?: string;
        wordmark?: string;
    };
    /** Choices of the "get a quote" popup. */
    quoteServices: NonNullable<SiteChromeWeb['quoteServices']>;
    humanCheck?: SiteChromeWeb['humanCheck'];
    /** WhatsApp number link for the floating button, taken from the contact channels. */
    whatsapp?: { href: string; label: string };
}

const ARABIC_INDIC = /[٠-٩۰-۹]/g;

/** Builds a `https://wa.me/<digits>` link in international (966…) form from a phone number. */
export function whatsappHref(value: string): string | undefined {
    const normalized = value.replace(ARABIC_INDIC, (ch) => {
        const code = ch.charCodeAt(0);
        return String(code >= 0x06f0 ? code - 0x06f0 : code - 0x0660);
    });
    const trimmed = normalized.trim();
    const digitsOnly = trimmed.replace(/\D/g, '');
    if (!digitsOnly) return undefined;

    let digits = digitsOnly;
    if (digits.startsWith('00')) {
        digits = digits.slice(2);
    } else if (!trimmed.startsWith('+')) {
        if (digits.startsWith('0')) {
            digits = `966${digits.slice(1)}`;
        } else if (digits.length === 9 && digits.startsWith('5')) {
            digits = `966${digits}`;
        }
    }
    if (digits.startsWith('9660') && digits.length === 13) {
        digits = `966${digits.slice(4)}`;
    }
    return digits ? `https://wa.me/${digits}` : undefined;
}

const navItem = (lang: Lang, item: NavItem): NavItem => ({
    ...item,
    href: localizeHref(lang, item.href),
    ...(item.children ? { children: item.children.map((child: NavItem) => navItem(lang, child)) } : {}),
});
const link = (lang: Lang, l: LinkRef): LinkRef => ({ ...l, href: localizeHref(lang, l.href) });
const channel = (lang: Lang, c: ContactChannel): ContactChannel => {
    const explicit = c.href?.trim();
    if (explicit) return { ...c, href: localizeHref(lang, explicit) };
    if (c.type === 'whatsapp' && c.value) {
        const built = whatsappHref(c.value);
        if (built) return { ...c, href: built };
    }
    return { ...c };
};

/**
 * `/api/site/chrome` → props for Header, UtilityBar, Footer and WhatsAppFloat. The API sends route paths without the
 * language prefix; this adds it (research R2). `switchHref` is the current page in the other language, computed by the
 * layout so the switch keeps the path and query (FR-002).
 */
export function toChromeProps(chrome: SiteChromeWeb, lang: Lang, switchHref?: string): ChromeProps {
    const utilityPhone = channel(lang, chrome.utility.phone as ContactChannel);
    const footerContacts = chrome.footer.contacts.map((c) => channel(lang, c as ContactChannel));
    const whatsapp = [...footerContacts, utilityPhone].find((c) => c.type === 'whatsapp' && c.href);
    return {
        logo: { href: localizeHref(lang, chrome.logo.href), label: chrome.logo.label },
        utility: { ...chrome.utility, phone: utilityPhone },
        nav: (chrome.nav as NavItem[]).map((item) => navItem(lang, item)),
        cta: link(lang, chrome.cta as ActionRef) as ActionRef,
        localeSwitch: chrome.localeSwitch
            ? { current: chrome.localeSwitch.current, label: chrome.localeSwitch.label, href: switchHref ?? chrome.localeSwitch.href }
            : undefined,
        footer: {
            description: chrome.footer.description,
            socials: chrome.footer.socials,
            columns: chrome.footer.columns.map((col) => ({ ...col, links: col.links.map((l) => link(lang, l as LinkRef)) })),
            contacts: footerContacts,
            legal: { ...chrome.footer.legal, links: chrome.footer.legal.links.map((l) => link(lang, l as LinkRef)) },
            backToTopLabel: chrome.footer.backToTopLabel,
            wordmark: chrome.footer.wordmark,
        },
        whatsapp: whatsapp ? { href: whatsapp.href!, label: whatsapp.label } : undefined,
        quoteServices: chrome.quoteServices ?? [],
        humanCheck: chrome.humanCheck,
    };
}
