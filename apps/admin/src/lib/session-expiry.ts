import { z } from 'zod'

/** What the sign-in address may carry. The router reads `expired=1` as the number 1, so both forms are accepted. */
export const signInSearchSchema = z.object({ redirect: z.string().optional(), expired: z.union([z.string(), z.number()]).optional() })

/**
 * Where to send a user whose session ended: the sign-in page, which says why, and the page they were on so signing in
 * brings them back (ADM-31). Only a path on this site is kept as the return address.
 */
export function signInUrlAfterExpiry(location: { pathname: string; search?: string; hash?: string }): string {
  const { pathname, search = '', hash = '' } = location
  if (pathname === '/sign-in' || !pathname.startsWith('/') || pathname.startsWith('//')) return '/sign-in?expired=1'
  const params = new URLSearchParams({ redirect: `${pathname}${search}${hash}`, expired: '1' })
  return `/sign-in?${params.toString()}`
}
