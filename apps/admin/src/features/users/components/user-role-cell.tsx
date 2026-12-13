import type { AdminViewUserModel } from '@repo/shared'
import { useT } from '@/i18n/use-t'
import { useRoleName } from '@/lib/role-name'

export function UserRoleCell({ role }: { role: AdminViewUserModel['role'] }) {
  const t = useT()
  const roleName = useRoleName()
  return <div className='w-fit ps-2 text-nowrap'>{role ? roleName(role) : t('users.noRole')}</div>
}
