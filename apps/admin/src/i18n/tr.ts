import { getLanguage } from './current'
import { AR, type Phrase } from './phrases'

export type { Phrase }
export type PhraseVars = Record<string, string | number | null | undefined>

function fill(text: string, vars?: PhraseVars): string {
  if (!vars) return text
  const numbers = new Intl.NumberFormat(getLanguage() === 'ar' ? 'ar-SA-u-nu-latn' : 'en-US')
  return text.replace(/\{(\w+)\}/g, (match, name: string) => {
    if (!(name in vars)) return match
    const value = vars[name]
    return typeof value === 'number' ? numbers.format(value) : String(value ?? '')
  })
}

/**
 * The text of the interface in the current language. The English sentence is the key; `phrases.ts` holds its Arabic, so
 * a sentence without Arabic does not type-check (feature 005, FR-041).
 */
export function tr(phrase: Phrase, vars?: PhraseVars): string {
  return fill(getLanguage() === 'ar' ? AR[phrase] : phrase, vars)
}

/** For text that arrives at run time (shared validation messages, field labels): translated when it is a known phrase. */
export function trAny(text: string): string {
  return getLanguage() === 'ar' && Object.prototype.hasOwnProperty.call(AR, text) ? AR[text as Phrase] : text
}

/** A stored bilingual value (a title, a name) in the interface language, or in the other one when that is empty. */
export function pickText(value: { ar?: string | null; en?: string | null } | null | undefined): string {
  if (!value) return ''
  return (getLanguage() === 'ar' ? value.ar || value.en : value.en || value.ar) ?? ''
}
