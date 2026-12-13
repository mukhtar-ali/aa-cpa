import type { Translatable } from '@repo/design-system/types';
import type { Lang } from '@/src/lib/i18n/dictionaries';

/** The API flags text it had to take from Arabic (`isFallback`); on another language's page the components mark it as Arabic. */
export const arabicFallback = (item: { isFallback?: boolean }, lang: Lang): Translatable => (item.isFallback && lang !== 'ar' ? { textLang: 'ar' } : {});
