/**
 * Finds where stored images are used, by reading the content itself (feature 005, Story 8). Nothing is cached, so an
 * image that is in use can never look unused.
 */

export type AltText = { ar: string; en: string };

/** One mention of an image in a piece of content. */
export interface ImageReference {
    /** The object key of the image, so differently written addresses of one file count as the same image. */
    key: string;
    url: string;
    entityType: string;
    entityId: string;
    label: string;
    /** Where in the row: column, then keys and indexes inside it. */
    path: (string | number)[];
    /** The description stored beside the address: both languages, one text, or none at all. */
    alt?: AltText | string;
    width?: number;
    height?: number;
}

export type KeyOfUrl = (url: string) => string | undefined;

type Found = Omit<ImageReference, 'entityType' | 'entityId' | 'label'>;

const HTML_ADDRESS = /(?:src|href)\s*=\s*["']([^"']+)["']/gi;

const asAlt = (value: unknown): AltText | string | undefined => {
    if (typeof value === 'string') return value;
    if (value && typeof value === 'object') {
        const { ar, en } = value as Record<string, unknown>;
        return { ar: typeof ar === 'string' ? ar : '', en: typeof en === 'string' ? en : '' };
    }
    return undefined;
};

const asSize = (value: unknown) => (typeof value === 'number' && value > 0 ? Math.round(value) : undefined);

/** Every image address in `value`, however deep: image objects, plain address fields and pictures inside rich text. */
export function collectImages(value: unknown, keyOf: KeyOfUrl, path: (string | number)[] = [], out: Found[] = []): Found[] {
    if (typeof value === 'string') {
        const key = keyOf(value);
        if (key) out.push({ key, url: value, path });
        else if (value.includes('<')) {
            for (const match of value.matchAll(HTML_ADDRESS)) {
                const url = match[1].replace(/&amp;/g, '&');
                const inside = keyOf(url);
                if (inside) out.push({ key: inside, url, path });
            }
        }
    } else if (Array.isArray(value)) {
        value.forEach((item, index) => collectImages(item, keyOf, [...path, index], out));
    } else if (value && typeof value === 'object' && !(value instanceof Date)) {
        const object = value as Record<string, unknown>;
        const addressField = ['url', 'src'].find((name) => typeof object[name] === 'string' && keyOf(object[name] as string));
        if (addressField) {
            const url = object[addressField] as string;
            out.push({ key: keyOf(url)!, url, path, alt: asAlt(object.alt), width: asSize(object.width), height: asSize(object.height) });
        }
        for (const [name, child] of Object.entries(object)) {
            if (name !== addressField) collectImages(child, keyOf, [...path, name], out);
        }
    }
    return out;
}

/** The tables whose text is public content. `translations` rows are read with their parent. */
export const CONTENT_SOURCES = [
    { entityType: 'service', model: 'service', translations: 'ServiceTranslation' },
    { entityType: 'sector', model: 'sector', translations: 'SectorTranslation' },
    { entityType: 'article', model: 'news', translations: 'NewsTranslation' },
    { entityType: 'job', model: 'job', translations: 'JobTranslation' },
    { entityType: 'article_category', model: 'articleCategory' },
    { entityType: 'author', model: 'author' },
    { entityType: 'job_department', model: 'jobDepartment' },
    { entityType: 'office', model: 'office' },
    { entityType: 'testimonial', model: 'testimonial' },
    { entityType: 'client_logo', model: 'clientLogo' },
    { entityType: 'credential', model: 'credential' },
    { entityType: 'faq', model: 'faqItem' },
    { entityType: 'section', model: 'section' },
    { entityType: 'seo', model: 'seo' },
] as const;

const text = (value: unknown): string => {
    if (typeof value === 'string') return value;
    const { en, ar } = (value ?? {}) as { en?: string; ar?: string };
    return en || ar || '';
};

function labelOf(row: Record<string, any>): string {
    const titles: { language: string; title?: string }[] = row.translations ?? [];
    const title = titles.find((t) => t.language === 'en')?.title || titles.find((t) => t.language === 'ar')?.title;
    return title || text(row.title) || text(row.name) || text(row.city) || text(row.question) || row.type || row.pageKey || row.slug || row.id;
}

/** Every image mentioned by content that has not been deleted. `db` is Prisma or a transaction of it. */
export async function scanContent(db: any, keyOf: KeyOfUrl): Promise<ImageReference[]> {
    const references: ImageReference[] = [];
    for (const source of CONTENT_SOURCES) {
        const rows: Record<string, any>[] = await db[source.model].findMany({
            where: { isDeleted: false },
            ...('translations' in source ? { include: { translations: true } } : {}),
        });
        for (const row of rows) {
            const found = collectImages({ ...row, translations: undefined }, keyOf);
            for (const translation of row.translations ?? []) {
                collectImages(translation, keyOf, ['translations', translation.language], found);
            }
            const label = String(labelOf(row)).slice(0, 200);
            for (const reference of found) {
                references.push({ ...reference, entityType: source.entityType, entityId: row.id, label });
            }
        }
    }
    return references;
}

/** A place that keeps its own description, which a change in the library must not replace. */
export function keepsOwnAlt(alt: ImageReference['alt'], library: AltText): boolean {
    if (alt === undefined) return false;
    if (typeof alt === 'string') return alt !== '' && alt !== library.ar && alt !== library.en;
    if (!alt.ar && !alt.en) return false;
    return alt.ar !== library.ar || alt.en !== library.en;
}

/** True when the place stores a two-language description that follows the library's. */
export function followsLibrary(alt: ImageReference['alt'], library: AltText): alt is AltText {
    return typeof alt === 'object' && !keepsOwnAlt(alt, library);
}
