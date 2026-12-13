import type { RoleViewModel } from '@repo/shared'
import type { RoleDraft } from './role-editor-dialog'

const withSuffix = (name: string, suffix: string) => `${name.slice(0, 80 - suffix.length)}${suffix}`

/** A new role with the same ticks, opened so it can be renamed. */
export function copyOf(role: RoleViewModel): RoleDraft {
  return {
    nameAr: withSuffix(role.nameAr, ' (نسخة)'),
    nameEn: withSuffix(role.nameEn, ' (copy)'),
    description: role.description ?? '',
    permissions: role.permissions,
  }
}
