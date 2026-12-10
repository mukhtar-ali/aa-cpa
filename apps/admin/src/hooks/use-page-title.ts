import { useEffect } from 'react'

const SITE = 'AlShubayshiri Admin'

/** The browser tab and history say which screen this is, not just the site name (ADM-37). */
export const pageTitle = (title?: string) => (title ? `${title} | ${SITE}` : SITE)

export function usePageTitle(title?: string) {
  useEffect(() => {
    document.title = pageTitle(title)
    return () => {
      document.title = SITE
    }
  }, [title])
}
