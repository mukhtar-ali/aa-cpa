import { LanguageEnum } from '@repo/shared';

/**
 * Prisma's generated `Language` enum is structurally identical to (but nominally
 * distinct from) `@repo/shared`'s `LanguageEnum` — both resolve to 'en' | 'ar' at
 * runtime, so this cast is safe. Used when passing Prisma translation rows into
 * shared helpers (e.g. `buildMultiLangField`) that are typed against `LanguageEnum`.
 */
export const withSharedLang = <T extends { language: unknown }>(
    rows: T[],
): (Omit<T, 'language'> & { language: LanguageEnum })[] =>
    rows as unknown as (Omit<T, 'language'> & { language: LanguageEnum })[];

/** True for a value that shows something: a non-blank string, a non-empty array, or any other non-null value. */
export const hasContent = (value: unknown): boolean => {
    if (value === null || value === undefined) return false;
    if (typeof value === 'string') return value.trim() !== '';
    if (Array.isArray(value)) return value.length > 0;
    return true;
};

/**
 * The translation to show for `lang`, field by field: every field left empty in that language falls back to the
 * fallback row (Arabic, the site's primary language). QA round 2, blocker 1: content saved with English left empty
 * showed blank headings, titles and cards on the English pages because a present-but-empty English row won.
 */
export function mergeTranslation<T extends Record<string, any>>(
    primary: T | undefined | null,
    fallback: T | undefined | null,
): T {
    const merged: Record<string, any> = { ...(fallback ?? {}) };
    for (const [key, value] of Object.entries(primary ?? {})) {
        if (hasContent(value) || !hasContent(merged[key])) merged[key] = value;
    }
    return merged as T;
}

/** mergeTranslation for a list of translation rows: `lang` over Arabic (or the first row when there is no Arabic). */
export function pickTranslation<T extends { language: unknown }>(
    translations: T[] | undefined | null,
    lang: string,
): T & Record<string, any> {
    const rows = translations ?? [];
    const langRow = rows.find((t) => t.language === lang);
    const arRow = rows.find((t) => t.language === 'ar') ?? rows[0];
    return mergeTranslation(langRow, arRow) as T;
}
