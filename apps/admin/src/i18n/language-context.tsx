import { createContext, useContext } from 'react'
import { getLanguage, type AdminLanguage } from './current'

export type { AdminLanguage }

const LanguageContext = createContext<AdminLanguage | null>(null)

/** Overrides the language for part of the tree (tests); the app itself follows `getLanguage()`. */
export function LanguageProvider({ language, children }: { language?: AdminLanguage; children: React.ReactNode }) {
  return <LanguageContext value={language ?? null}>{children}</LanguageContext>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useLanguage(): AdminLanguage {
  return useContext(LanguageContext) ?? getLanguage()
}
