import { useAuthStore } from '@/stores/auth-store'
import { getCurrentUser } from './auth-api'
import { createUserRefresher } from './refresh-user'

/** The one refresher the route guard and the focus listener share. */
export const userRefresher = createUserRefresher({
  fetchUser: getCurrentUser,
  getUser: () => useAuthStore.getState().auth.user,
  setUser: (user) => useAuthStore.getState().auth.setUser(user),
})
