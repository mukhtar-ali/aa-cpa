import { describe, expect, it } from 'vitest'
import { signInSearchSchema, signInUrlAfterExpiry } from './session-expiry'

// ADM-31: a session that ended during a save landed on sign-in with no message and no way back.
describe('signInUrlAfterExpiry', () => {
  const decode = (url: string) => new URL(url, 'http://x')

  it('keeps the page (with its query and hash) as the return address and says the session expired', () => {
    const url = decode(signInUrlAfterExpiry({ pathname: '/news', search: '?page=2&status=draft', hash: '#top' }))
    expect(url.pathname).toBe('/sign-in')
    expect(url.searchParams.get('redirect')).toBe('/news?page=2&status=draft#top')
    expect(url.searchParams.get('expired')).toBe('1')
  })

  // The router turns `expired=1` into the number 1; refusing it crashed the sign-in page.
  it('accepts its own flag as the router reads it', () => {
    expect(signInSearchSchema.parse({ expired: 1, redirect: '/news' })).toEqual({ expired: 1, redirect: '/news' })
    expect(signInSearchSchema.parse({})).toEqual({})
  })

  it('has no return address from the sign-in page itself, so it cannot loop', () => {
    const url = decode(signInUrlAfterExpiry({ pathname: '/sign-in', search: '?expired=1' }))
    expect(url.searchParams.get('redirect')).toBeNull()
    expect(url.searchParams.get('expired')).toBe('1')
  })

  it.each(['//evil.example/x', 'https://evil.example', 'javascript:alert(1)'])('never keeps %j as a return address', (pathname) => {
    expect(decode(signInUrlAfterExpiry({ pathname })).searchParams.get('redirect')).toBeNull()
  })
})
