/**
 * Maps section data saved in an earlier shape (the first content seed) onto the shape in `SECTION_REGISTRY`, which is what the
 * public pages read and what the admin editor saves. Applied on every read, so existing databases need no migration or re-seed.
 * Data already in the current shape passes through unchanged.
 */
type Data = Record<string, any>;

const isObject = (value: unknown): value is Data => !!value && typeof value === 'object' && !Array.isArray(value);

const both = (ar: string, en: string) => ({ ar, en });

/** `from` moves to `to` unless `to` already has a value. */
function rename(data: Data, from: string, to: string) {
    if (data[from] === undefined) return;
    if (data[to] === undefined) data[to] = data[from];
    delete data[from];
}

function siteChrome(data: Data): Data {
    rename(data, 'utilityBar', 'utility');
    if (isObject(data.utility)) {
        data.utility = { ...data.utility };
        rename(data.utility, 'licenseText', 'license');
        rename(data.utility, 'licence', 'license');
        rename(data.utility, 'networkText', 'network');
        rename(data.utility, 'cityText', 'city');
    }
    rename(data, 'navItems', 'nav');

    const channels = isObject(data.contactChannels) ? data.contactChannels : undefined;
    const needsFooter = ['footerDescription', 'wordmarkText', 'wordmark', 'copyright', 'socials', 'contactChannels', 'crNumber', 'vatNumber'].some(
        (key) => data[key] !== undefined,
    );
    if (!needsFooter) return data;

    const footer: Data = { ...(isObject(data.footer) ? data.footer : {}) };
    footer.description ??= data.footerDescription;
    footer.wordmark ??= data.wordmarkText ?? data.wordmark;
    footer.copyright ??= data.copyright;
    if (!Array.isArray(footer.registry)) {
        footer.registry = [
            data.crNumber ? `CR ${data.crNumber}` : '',
            data.vatNumber ? `VAT ${data.vatNumber}` : '',
        ].filter(Boolean);
    }
    if (!Array.isArray(footer.socials) && Array.isArray(data.socials)) {
        footer.socials = data.socials.map((social: Data) => {
            const network = social.network === 'twitter' ? 'x' : social.network;
            return { network, href: social.href ?? social.url ?? '', label: social.label ?? both(network, network) };
        });
    }
    if (!Array.isArray(footer.contacts)) {
        footer.contacts = Array.isArray(data.contactChannels)
            ? data.contactChannels
            : [
                  channels?.phone && { type: 'phone', label: both('الهاتف', 'Phone'), value: channels.phone },
                  channels?.email && { type: 'email', label: both('البريد الإلكتروني', 'Email'), value: channels.email },
                  channels?.whatsapp && { type: 'whatsapp', label: both('واتساب', 'WhatsApp'), value: channels.whatsapp },
                  channels?.workingHours && { type: 'hours', label: both('ساعات العمل', 'Working hours'), value: channels.workingHours },
              ].filter(Boolean);
    }
    if (isObject(data.utility) && !data.utility.phone && channels?.phone) {
        data.utility.phone = { label: both('الهاتف', 'Phone'), value: channels.phone };
    }

    for (const key of ['footerDescription', 'wordmarkText', 'wordmark', 'copyright', 'socials', 'contactChannels', 'crNumber', 'vatNumber']) {
        delete data[key];
    }
    return { ...data, footer };
}

function pageHome(data: Data): Data {
    rename(data, 'servicesBlock', 'services');
    if (isObject(data.hero) && !Array.isArray(data.hero.actions)) {
        const { primaryCta, secondaryCta, ...hero } = data.hero;
        const actions = [
            primaryCta && { ...primaryCta, variant: 'primary' },
            secondaryCta && { ...secondaryCta, variant: 'secondary' },
        ].filter(Boolean);
        if (actions.length) data.hero = { ...hero, actions };
    }
    return data;
}

function serviceShared(data: Data): Data {
    if (data.expertCta && !data.ctaCards) {
        data.ctaCards = { expert: data.expertCta };
        delete data.expertCta;
    }
    return data;
}

export function normalizeSectionData<T = Data>(type: string, raw: unknown): T {
    if (!isObject(raw)) return raw as T;
    const data: Data = { ...raw };
    if (type === 'site-chrome') return siteChrome(data) as T;
    if (type === 'page-home') return pageHome(data) as T;
    if (type === 'service-shared') return serviceShared(data) as T;
    return data as T;
}
