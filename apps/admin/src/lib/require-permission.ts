import { redirect } from '@tanstack/react-router'
import type { PermissionEnum } from '@repo/shared'
import { useAuthStore } from '@/stores/auth-store'

/**
 * TanStack Router `beforeLoad` guard: redirects to /403 if the current user
 * has none of the given permissions. Complements the sidebar's permission filtering
 * (which only hides links) by also blocking direct navigation to the URL.
 */
export function requirePermission(...anyOf: PermissionEnum[]) {
    return () => {
        const { user } = useAuthStore.getState().auth
        if (!anyOf.some((permission) => user?.permissions?.includes(permission))) {
            throw redirect({ to: '/403' })
        }
    }
}
