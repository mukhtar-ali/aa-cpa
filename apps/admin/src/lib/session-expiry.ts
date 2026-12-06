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
