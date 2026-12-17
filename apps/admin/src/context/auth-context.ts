/**
 * The authentication context and the hooks that read it. They live apart from AuthProvider so that file only exports
 * the component (fast refresh needs that).
 */
import { createContext, useContext } from 'react'
import type { AuthStore } from '@/types/auth'

export interface AuthContextValue {
  auth: AuthStore
  refreshUser: () => Promise<void>
}

export const AuthContext = createContext<AuthContextValue | undefined>(undefined)

/**
 * Hook to access authentication context
 *
 * Throws an error if used outside of AuthProvider.
 *
 * @returns AuthContextValue with auth store state and refreshUser function
 *
 * @example
 * ```tsx
 * const { auth, refreshUser } = useAuth()
 * const { user, accessToken, reset } = auth
 * ```
 */
export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext)
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return context
}

/**
 * Hook to check if user is authenticated
 *
 * @returns boolean indicating if user has valid token
 */
export function useIsAuthenticated(): boolean {
  const { auth } = useAuth()
  return !!auth.accessToken && !!auth.user
}

/**
 * Hook to get current user
 *
 * @returns AuthUser or null if not authenticated
 */
export function useCurrentUser() {
  const { auth } = useAuth()
  return auth.user
}
