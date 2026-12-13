import { tr } from '@/i18n/tr'
/** The firm's day: Riyadh, UTC+3 all year (no daylight saving). */
const TIME_ZONE = 'Asia/Riyadh'

export type PublicationStatus = 'published' | 'scheduled' | 'draft'

/**
 * A published item whose publish date is still ahead is not on the website yet (the public API hides it), so the admin
 * says "Scheduled" instead of "Published" (ADM-27).
 */
export function publicationStatus(
  item: { isPublished?: boolean; publishedAt?: string | Date | null },
  now: Date = new Date()
): PublicationStatus {
  if (!item.isPublished) return 'draft'
  if (!item.publishedAt) return 'published'
  const at = new Date(item.publishedAt)
  return !Number.isNaN(at.getTime()) && at.getTime() > now.getTime() ? 'scheduled' : 'published'
}

/** The calendar day (YYYY-MM-DD) a stored instant falls on in Riyadh, for a date box. */
export function riyadhDay(value: string | Date | null | undefined): string {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return new Intl.DateTimeFormat('en-CA', { timeZone: TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit' }).format(date)
}

/**
 * Midnight at the start of that day in Riyadh. A bare date was stored as midnight UTC, which is 03:00 in Riyadh, so an
 * article dated today stayed hidden until 03:00 (ADM-27).
 */
export function riyadhMidnight(day: string): string {
  return `${day}T00:00:00+03:00`
}

export const publicationLabel: Record<PublicationStatus, string> = {
  published: tr('Published'),
  scheduled: tr('Scheduled'),
  draft: tr('Draft'),
}

/** Badge look for each state. */
export const statusVariant = (status: PublicationStatus): 'success' | 'outline' | 'secondary' =>
  status === 'published' ? 'success' : status === 'scheduled' ? 'outline' : 'secondary'
