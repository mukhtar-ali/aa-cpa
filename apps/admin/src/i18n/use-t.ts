import { useCallback } from 'react'
import { useLanguage } from './language-context'
import { translate, type TranslationKey, type TranslationVars } from './translate'

/** `const t = useT(); t('audit.title')` — the admin's translation hook (feature 005). */
export function useT() {
  const language = useLanguage()
  return useCallback((key: TranslationKey, vars?: TranslationVars) => translate(language, key, vars), [language])
}

export { translate, type TranslationKey }
