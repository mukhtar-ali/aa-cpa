import { PERMISSION_AREAS, type PermissionAction, type PermissionArea, type PermissionEnum } from '@repo/shared'

/**
 * Ticks or unticks one box, keeping the rule the API applies: any action in an area includes viewing it, so View comes
 * with the first tick and takes the rest with it when removed.
 */
export function togglePermission(value: PermissionEnum[], areaKey: string, action: PermissionAction, checked: boolean): PermissionEnum[] {
  const area = (PERMISSION_AREAS as readonly PermissionArea[]).find((entry) => entry.key === areaKey)
  const permission = area?.actions[action]
  if (!area || !permission) return value
  const next = new Set(value)
  if (checked) {
    next.add(permission)
    if (area.actions.view) next.add(area.actions.view)
  } else if (action === 'view') {
    for (const each of Object.values(area.actions)) next.delete(each)
  } else {
    next.delete(permission)
  }
  return [...next]
}
