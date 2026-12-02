import type { TextLang } from '../types';

/** Attributes for content shown in another language than the page: screen readers switch voice and the text reads in its own direction. */
export const textLangProps = (textLang?: TextLang) => (textLang ? ({ lang: textLang, dir: 'rtl' } as const) : undefined);
