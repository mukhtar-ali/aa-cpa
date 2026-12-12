import { useState } from 'react'
import type { AdminViewUserModel } from '@repo/shared'
import { Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { useSingleFlight } from '@/hooks/use-single-flight'
import { useT } from '@/i18n/use-t'
import { useRoles, useSetUserRole } from '../hooks/use-users'
import { RoleSelect } from './role-select'

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  currentRow: AdminViewUserModel
}

export function UsersRoleDialog({ open, onOpenChange, currentRow }: Props) {
  const t = useT()
  const { data: roles, isError } = useRoles(open)
  const setRole = useSetUserRole()
  const [roleId, setRoleId] = useState(currentRow.role?.id ?? '')

  const save = useSingleFlight(async () => {
    try {
      await setRole.mutateAsync({ userId: currentRow.id, roleId })
      onOpenChange(false)
    } catch {
      // Error handled by the mutation hook
    }
  })

  return (
    <Dialog open={open} onOpenChange={(state) => !setRole.isPending && onOpenChange(state)}>
      <DialogContent className='sm:max-w-md'>
        <DialogHeader className='text-start'>
          <DialogTitle>{t('users.changeRoleFor', { name: currentRow.fullName })}</DialogTitle>
          <DialogDescription>{t('users.roleHelp')}</DialogDescription>
        </DialogHeader>
        {isError ? (
          <p role='alert' className='text-sm text-destructive'>{t('users.rolesLoadFailed')}</p>
        ) : (
          <RoleSelect id='user-role' roles={(roles ?? []).filter((role) => role.assignable)} value={roleId} onChange={setRoleId} />
        )}
        <DialogFooter>
          <Button onClick={() => void save()} disabled={setRole.isPending || !roleId || roleId === currentRow.role?.id}>
            {setRole.isPending && <Loader2 className='me-2 h-4 w-4 animate-spin' />}
            {t('users.save')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
