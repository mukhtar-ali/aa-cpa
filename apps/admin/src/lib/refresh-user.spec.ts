import { describe, expect, it, vi } from 'vitest'
import type { AuthUser } from '@/types/auth'
import { USER_REFRESH_INTERVAL_MS, createUserRefresher } from './refresh-user'

// ADM-29: a permission changed by an administrator did not reach a signed-in user until they signed in again.
const user = (permissions: string[]): AuthUser => ({ id: '1', email: 'a@b.sa', fullName: 'A', username: 'a', permissions }) as AuthUser

function setup(fetchUser: () => Promise<AuthUser>, cached: AuthUser | null = user(['news.view'])) {
  let clock = 1_000_000
  let current = cached
  const setUser = vi.fn((next: AuthUser) => { current = next })
  const refresher = createUserRefresher({ fetchUser, getUser: () => current, setUser, now: () => clock })
  return { refresher, setUser, advance: (ms: number) => { clock += ms } }
}

describe('user refresher', () => {
  it('picks up changed permissions', async () => {
    const { refresher, setUser } = setup(async () => user(['news.view', 'news.manage']))
    await refresher.refresh()
    expect(setUser).toHaveBeenCalledWith(user(['news.view', 'news.manage']))
  })

  it('does not touch the store when nothing changed', async () => {
    const { refresher, setUser } = setup(async () => user(['news.view']))
    await refresher.refresh()
    expect(setUser).not.toHaveBeenCalled()
  })

  it('asks the API at most once per interval, and again after it', async () => {
    const fetchUser = vi.fn(async () => user(['news.view']))
    const { refresher, advance } = setup(fetchUser)
    await refresher.refresh()
    await refresher.refresh()
    expect(fetchUser).toHaveBeenCalledTimes(1)
    advance(USER_REFRESH_INTERVAL_MS + 1)
    await refresher.refresh()
    expect(fetchUser).toHaveBeenCalledTimes(2)
  })

  it('force asks even inside the interval', async () => {
    const fetchUser = vi.fn(async () => user(['news.view']))
    const { refresher } = setup(fetchUser)
    await refresher.refresh()
    await refresher.refresh(true)
    expect(fetchUser).toHaveBeenCalledTimes(2)
  })

  it('shares one request between simultaneous callers', async () => {
    const fetchUser = vi.fn(async () => user(['news.view']))
    const { refresher } = setup(fetchUser)
    await Promise.all([refresher.refresh(), refresher.refresh(), refresher.refresh()])
    expect(fetchUser).toHaveBeenCalledTimes(1)
  })

  it('keeps the cached user when the request fails, and does not retry until the interval passes', async () => {
    const fetchUser = vi.fn(async () => { throw new Error('offline') })
    const { refresher, setUser, advance } = setup(fetchUser)
    await expect(refresher.refresh()).resolves.toBeUndefined()
    await refresher.refresh()
    expect(setUser).not.toHaveBeenCalled()
    expect(fetchUser).toHaveBeenCalledTimes(1)
    advance(USER_REFRESH_INTERVAL_MS + 1)
    await refresher.refresh()
    expect(fetchUser).toHaveBeenCalledTimes(2)
  })

  it('markFresh skips the next refresh inside the interval', async () => {
    const fetchUser = vi.fn(async () => user(['news.view']))
    const { refresher } = setup(fetchUser)
    refresher.markFresh()
    await refresher.refresh()
    expect(fetchUser).not.toHaveBeenCalled()
  })
})
