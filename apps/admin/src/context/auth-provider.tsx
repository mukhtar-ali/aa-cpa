/**
 * Authentication Provider for Backend JWT Integration
 *
 * This provider wraps the application and supplies authentication context.
 * It uses the existing auth store for state management and provides
 * a clean API for authentication operations.
 *
 * Features:
 * - Provides authentication context via React Context
 * - Provides helper hooks for authentication state
 */
import type { ReactNode } from 'react'
import { AuthContext, type AuthContextValue } from './auth-context'
import { useAuthStore } from '@/stores/auth-store'
import { getCurrentUser } from '@/lib/auth-api'
import { isSessionRejected } from '@/lib/session-rejected'

export interface AuthProviderProps {
  children: ReactNode
}

/**
 * Authentication Provider Component
 *
 * Wraps the application to provide authentication context.
 *
 * Usage:
 * ```tsx
 * <AuthProvider>
 *   <App />
 * </AuthProvider>
 * ```
 */
export function AuthProvider({ children }: AuthProviderProps) {
  const auth = useAuthStore((state) => state.auth)

  /**
   * Refresh current user data from the backend
   * Useful for syncing user state after token refresh
   */
  const refreshUser = async (): Promise<void> => {
    if (!auth.accessToken) return

    try {
      const user = await getCurrentUser()
      auth.setUser(user)
    } catch (error) {
      console.error('Failed to refresh user data:', error)
      // Keep the cached user unless the sign-in itself was refused.
      if (isSessionRejected(error)) auth.reset()
    }
  }

  // Token expiry is deliberately NOT handled here: the access token is short-lived and lib/api.ts silently renews it
  // from the httpOnly refresh cookie on the next 401. Clearing the session on expiry would log people out even
  // though their refresh cookie is still valid.

  const contextValue: AuthContextValue = {
    auth,
    refreshUser,
  }

  return (
    <AuthContext.Provider value={contextValue}>{children}</AuthContext.Provider>
  )
}
