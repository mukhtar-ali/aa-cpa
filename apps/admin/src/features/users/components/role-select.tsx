import type { RoleViewModel } from '@repo/shared'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { useT } from '@/i18n/use-t'
import { useRoleName } from '@/lib/role-name'

type Props = {
  id: string
  roles: RoleViewModel[]
  value: string
  onChange: (roleId: string) => void
}

export function RoleSelect({ id, roles, value, onChange }: Props) {
  const t = useT()
  const roleName = useRoleName()
  return (
    <div className='flex flex-col gap-2'>
      <Label htmlFor={id}>{t('users.role')}</Label>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger id={id} className='w-full'>
          <SelectValue placeholder={t('users.chooseRole')} />
        </SelectTrigger>
        <SelectContent>
          {roles.map((role) => (
            <SelectItem key={role.id} value={role.id}>
              {roleName(role)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  )
}
