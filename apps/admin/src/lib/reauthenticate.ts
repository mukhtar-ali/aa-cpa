import { tr } from '@/i18n/tr'
import axios from 'axios'
import { endpoint, type AdminAuthUserModel } from '@repo/shared'
import type { AuthUser } from '@/types/auth'

const API_BASE_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:3001'

/**
 * Signs the same person in again from the session-expired dialog. It uses plain axios on purpose: the app's own client
 * treats a 401 as "session expired" and would open the dialog again on a wrong password instead of showing the error.
 */
export async function reauthenticate(email: string, password: string): Promise<{ token: string; user: AuthUser }> {
  const login = await axios.post<{ token: string }>(
    `${API_BASE_URL}${endpoint.auth.login}`,
    { email, password },
    { withCredentials: true },
  )
  const token = login.data.token
  const me = await axios.get<AdminAuthUserModel>(`${API_BASE_URL}${endpoint.auth.me}`, {
    withCredentials: true,
    headers: { Authorization: `Bearer ${token}` },
  })
  return {
    token,
    user: {
      id: me.data.id,
      email: me.data.email,
      fullName: me.data.fullName,
      username: me.data.username,
      permissions: me.data.premissions,
    },
  }
}

/** The message to show under the password field for a failed sign-in. */
export function reauthenticateErrorMessage(error: unknown): string {
  const status = (error as { response?: { status?: number } } | null)?.response?.status
  if (status === 400 || status === 401) return tr('The email or password is not correct.')
  if (status === 429) return tr('Too many attempts. Wait a few minutes and try again.')
  return tr('Could not sign in. Check your connection and try again.')
}
