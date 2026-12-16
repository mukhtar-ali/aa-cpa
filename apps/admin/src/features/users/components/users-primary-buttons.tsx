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
      <Button onClick={() => setOpen('add')}>
        <UserPlus className='size-4' />
        {tr('Add user')}
      </Button>
    </div>
  )
}
