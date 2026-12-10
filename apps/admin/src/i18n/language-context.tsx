import { createContext, useContext } from 'react'
import { useDirection } from '@/context/direction-provider'

export type AdminLanguage = 'ar' | 'en'

const LanguageContext = createContext<AdminLanguage | null>(null)

/**
 * The admin's interface language. Until the saved per-user preference arrives (feature 005, Story 10) it follows the
 * direction setting: right-to-left means Arabic.
 */
export function LanguageProvider({ language, children }: { language?: AdminLanguage; children: React.ReactNode }) {
  return <LanguageContext value={language ?? null}>{children}</LanguageContext>
}

function useDirectionLanguage(): AdminLanguage {
  try {
    return useDirection().dir === 'rtl' ? 'ar' : 'en'
  } catch {
    return 'en'
  }
}

// eslint-disable-next-line react-refresh/only-export-components
export function useLanguage(): AdminLanguage {
  const explicit = useContext(LanguageContext)
  const fromDirection = useDirectionLanguage()
  return explicit ?? fromDirection
}
