import { PERMISSION_AREAS, type PermissionAction, type PermissionArea, type PermissionEnum } from '@repo/shared'
import { useAuthStore } from '@/stores/auth-store'

export type PermissionAreaKey = (typeof PERMISSION_AREAS)[number]['key']

/**
 * What the signed-in user may do in one area. Screens hide what the API would refuse; anything already on the website
 * also needs Publish (`canChange`), whether it is being edited or removed.
 */
export function useAreaAccess(key: PermissionAreaKey) {
  const held = useAuthStore((state) => state.auth.user?.permissions)
  const actions = (PERMISSION_AREAS as readonly PermissionArea[]).find((area) => area.key === key)!.actions
  const may = (action: PermissionAction) => {
    const permission: PermissionEnum | undefined = actions[action]
    return Boolean(permission && held?.includes(permission))
  }
  const publish = may('publish')
  return {
    view: may('view'),
    create: may('create'),
    update: may('update'),
    delete: may('delete'),
    export: may('export'),
    erase: may('erase'),
    publish,
    canChange: (live: boolean | undefined) => !live || publish,
  }
}
