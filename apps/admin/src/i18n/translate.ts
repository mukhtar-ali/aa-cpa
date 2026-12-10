import { ar } from './ar'
import { en, type Dictionary, type PluralForms } from './en'
import type { AdminLanguage } from './language-context'

const DICTIONARIES: Record<AdminLanguage, Dictionary> = { en, ar }

type Join<K, P> = K extends string ? (P extends string ? `${K}.${P}` : never) : never
type Leaves<T> = {
  [K in keyof T & string]: T[K] extends string ? K : T[K] extends { other: string } ? K : Join<K, Leaves<T[K]>>
}[keyof T & string]

/** Every key `t()` accepts, e.g. `audit.filters.actor`. */
export type TranslationKey = Leaves<typeof en>
export type TranslationVars = Record<string, string | number>

/** Walks the dictionary; a level may hold dotted keys such as `'content.publish'`, so the longest match wins. */
function lookup(node: unknown, key: string): unknown {
  if (key === '') return node
  if (!node || typeof node !== 'object') return undefined
  const parts = key.split('.')
  for (let i = parts.length; i > 0; i--) {
    const head = parts.slice(0, i).join('.')
    if (head in node) {
      const found = lookup((node as Record<string, unknown>)[head], parts.slice(i).join('.'))
      if (found !== undefined) return found
    }
  }
  return undefined
}

function interpolate(text: string, vars?: TranslationVars, language: AdminLanguage = 'en'): string {
  if (!vars) return text
  return text.replace(/\{(\w+)\}/g, (match, name: string) => {
    const value = vars[name]
    if (value === undefined) return match
    return typeof value === 'number' ? new Intl.NumberFormat(language === 'ar' ? 'ar-SA' : 'en-US').format(value) : value
  })
}

/**
 * Translates `key` for `language`. A plural entry picks its form from `vars.count` with `Intl.PluralRules` (Arabic has
 * six forms). A key missing in Arabic falls back to English, then to the key itself, so the screen never shows blanks.
 */
export function translate(language: AdminLanguage, key: TranslationKey | string, vars?: TranslationVars): string {
  let entry = lookup(DICTIONARIES[language], key)
  if (entry === undefined && language !== 'en') entry = lookup(DICTIONARIES.en, key)
  if (entry && typeof entry === 'object' && 'other' in entry) {
    const forms = entry as PluralForms
    const count = Number(vars?.count ?? 0)
    // Arabic writes 0 with its own "zero" form; Intl.PluralRules maps 0 to "zero" for ar already.
    const category = new Intl.PluralRules(language === 'ar' ? 'ar' : 'en').select(count) as keyof PluralForms
    entry = forms[category] ?? forms.other
  }
  return typeof entry === 'string' ? interpolate(entry, vars, language) : key
}
