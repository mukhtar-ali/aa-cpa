export type LangCompleteness = 'complete' | 'partial' | 'missing'

export interface BilingualValueLike {
  ar?: string | null
  en?: string | null
}

export function computeTranslationStatus(fields: BilingualValueLike[] = []): {
  ar: LangCompleteness
  en: LangCompleteness
} {
  if (!fields || fields.length === 0) {
    return { ar: 'missing', en: 'missing' }
  }

  const checkLang = (lang: 'ar' | 'en'): LangCompleteness => {
    const filled = fields.filter((f) => Boolean(f?.[lang]?.trim())).length
    if (filled === 0) return 'missing'
    if (filled === fields.length) return 'complete'
    return 'partial'
  }

  return {
    ar: checkLang('ar'),
    en: checkLang('en'),
  }
}
