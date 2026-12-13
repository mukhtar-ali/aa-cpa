import { getCookie, setCookie } from '@/lib/cookies'

export type AdminLanguage = 'ar' | 'en'

export const LANGUAGE_COOKIE = 'admin_lang'
const ONE_YEAR = 60 * 60 * 24 * 365

/**
 * The interface language of this browser: the signed-in user's saved preference, remembered in a cookie so it is known
 * before the first screen renders. Arabic until someone says otherwise (the site's default language).
 */
export function getLanguage(): AdminLanguage {
  if (typeof document === 'undefined') return 'en'
  return getCookie(LANGUAGE_COOKIE) === 'en' ? 'en' : 'ar'
}

export function rememberLanguage(language: AdminLanguage): void {
  setCookie(LANGUAGE_COOKIE, language, ONE_YEAR)
}

/**
 * Takes over the language saved on the user's profile. Returns true when it differs from what the page was drawn in,
 * so the caller loads the page again: many labels are fixed once, when the program starts.
 */
export function adoptLanguage(language: AdminLanguage | undefined): boolean {
  if (!language || language === getLanguage()) return false
  rememberLanguage(language)
  return true
}
