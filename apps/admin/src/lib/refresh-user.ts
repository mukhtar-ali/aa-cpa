import type { AuthUser } from '@/types/auth'

export const USER_REFRESH_INTERVAL_MS = 15_000

export interface UserRefresherDeps {
  fetchUser: () => Promise<AuthUser>
  getUser: () => AuthUser | null
  setUser: (user: AuthUser) => void
  now?: () => number
}

/**
 * Keeps the signed-in user (and so their permissions) current. The user is cached in the browser, so a permission
 * changed by an administrator used to reach the menu and the route guards only after signing in again (ADM-29).
 * `refresh` asks the API at most once per interval, shares one request between callers, and keeps the cached user when
 * the request fails (an expired session is handled by the API client, not here).
 */
export function createUserRefresher({ fetchUser, getUser, setUser, now = Date.now }: UserRefresherDeps) {
  let last = 0
  let pending: Promise<void> | null = null

  async function run() {
    try {
      const me = await fetchUser()
      if (JSON.stringify(me) !== JSON.stringify(getUser())) setUser(me)
    } catch {
      // Keep the cached user; the next try comes after the interval.
    } finally {
      last = now()
      pending = null
    }
  }

  return {
    refresh(force = false): Promise<void> {
      if (pending) return pending
      if (!force && now() - last < USER_REFRESH_INTERVAL_MS) return Promise.resolve()
      pending = run()
      return pending
    },
    /** The user was just loaded from the API: no need to ask again for a while. */
    markFresh() {
      last = now()
    },
  }
}
