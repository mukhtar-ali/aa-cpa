import { createContext, useContext, useEffect } from 'react'
import { DirectionProvider as RdxDirProvider } from '@radix-ui/react-direction'
import { getLanguage } from '@/i18n/current'

export type Direction = 'ltr' | 'rtl'

const DirectionContext = createContext<{ dir: Direction } | null>(null)

/** The direction follows the interface language (feature 005, FR-040): Arabic is right-to-left. */
export function DirectionProvider({ children }: { children: React.ReactNode }) {
  const language = getLanguage()
  const dir: Direction = language === 'ar' ? 'rtl' : 'ltr'

  useEffect(() => {
    document.documentElement.setAttribute('dir', dir)
    document.documentElement.setAttribute('lang', language)
  }, [dir, language])

  return (
    <DirectionContext value={{ dir }}>
      <RdxDirProvider dir={dir}>{children}</RdxDirProvider>
    </DirectionContext>
  )
}

// eslint-disable-next-line react-refresh/only-export-components
export function useDirection() {
  const context = useContext(DirectionContext)
  if (!context) {
    throw new Error('useDirection must be used within a DirectionProvider')
  }
  return context
}
