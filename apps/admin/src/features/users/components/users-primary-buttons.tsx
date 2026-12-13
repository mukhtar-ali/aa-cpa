import { tr } from '@/i18n/tr'
import { PermissionEnum } from '@repo/shared'
import { useHasPermission } from '@/hooks/use-has-permission'
import {
    // MailPlus,
    UserPlus
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useUsers } from './users-provider'

export function UsersPrimaryButtons() {
  const { setOpen } = useUsers()
  // Only who may add users is offered the button.
  const canCreate = useHasPermission(PermissionEnum.AdminPortalUsersCreate)
  if (!canCreate) return null
  return (
    <div className='flex gap-2'>
      <Button className='gap-1' onClick={() => setOpen('add')}>
        <span>{tr('Add user')}</span> <UserPlus size={18} />
      </Button>
    </div>
  )
}
