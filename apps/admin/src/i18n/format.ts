import type { AdminLanguage } from './language-context'

const LOCALES: Record<AdminLanguage, string> = { ar: 'ar-SA', en: 'en-GB' }

/** Gregorian calendar and Arabic-Indic digits in Arabic; firm records are kept in Gregorian dates. */
const calendar = (language: AdminLanguage) => (language === 'ar' ? { calendar: 'gregory' as const } : {})

/** `seconds`: for lists where two entries can fall in the same minute. */
export function formatDateTime(value: string | Date, language: AdminLanguage, seconds = false): string {
  return new Intl.DateTimeFormat(LOCALES[language], { dateStyle: 'medium', timeStyle: seconds ? 'medium' : 'short', ...calendar(language) }).format(new Date(value))
}

export function formatDate(value: string | Date, language: AdminLanguage): string {
  return new Intl.DateTimeFormat(LOCALES[language], { dateStyle: 'medium', ...calendar(language) }).format(new Date(value))
}

export function formatNumber(value: number, language: AdminLanguage): string {
  return new Intl.NumberFormat(LOCALES[language]).format(value)
}

export function formatCurrency(value: number, language: AdminLanguage, currency = 'SAR'): string {
  return new Intl.NumberFormat(LOCALES[language], { style: 'currency', currency }).format(value)
}

const format = (value: string | Date, language: AdminLanguage, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat(LOCALES[language], { ...options, ...calendar(language) }).format(new Date(value))

export const formatDayMonth = (value: string | Date, language: AdminLanguage) => format(value, language, { day: 'numeric', month: 'short' })
export const formatTime = (value: string | Date, language: AdminLanguage) => format(value, language, { timeStyle: 'medium' })
export const formatWeekday = (value: string | Date, language: AdminLanguage) => format(value, language, { weekday: 'short' })

const STEPS: [Intl.RelativeTimeFormatUnit, number][] = [['year', 31536000], ['month', 2592000], ['day', 86400], ['hour', 3600], ['minute', 60]]

/** "3 days ago" / "قبل ٣ أيام". */
export function formatRelative(value: string | Date, language: AdminLanguage, now = Date.now()): string {
  const seconds = (new Date(value).getTime() - now) / 1000
  const [unit, size] = STEPS.find(([, step]) => Math.abs(seconds) >= step) ?? (['second', 1] as const)
  return new Intl.RelativeTimeFormat(LOCALES[language], { numeric: 'auto' }).format(Math.round(seconds / size), unit)
}
