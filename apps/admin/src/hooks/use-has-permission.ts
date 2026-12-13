import type { PermissionEnum } from '@repo/shared'
import { useAuthStore } from '@/stores/auth-store'

/** Whether the signed-in user holds `permission`. Controls the API would refuse are hidden, not just failing. */
export function useHasPermission(permission: PermissionEnum): boolean {
  return useAuthStore((state) => (state.auth.user?.permissions ?? []).includes(permission))
}
