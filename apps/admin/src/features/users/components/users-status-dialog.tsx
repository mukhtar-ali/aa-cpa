import { tr } from '@/i18n/tr'
import { Loader2 } from 'lucide-react'
import type { AdminViewUserModel } from '@repo/shared'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { useSetUserActive } from '../hooks/use-users'
import { useSingleFlight } from '@/hooks/use-single-flight'

type UsersStatusDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  currentRow: AdminViewUserModel
}

export function UsersStatusDialog({ open, onOpenChange, currentRow }: UsersStatusDialogProps) {
  const setUserActive = useSetUserActive()
  const isActive = currentRow.isActive !== false
  const willActivate = !isActive

  const handleConfirm = useSingleFlight(async () => {
    try {
      await setUserActive.mutateAsync({ userId: currentRow.id, isActive: willActivate })
      onOpenChange(false)
    } catch {
      // Error handled by the mutation hook
    }
  })

  return (
    <ConfirmDialog
      open={open}
      onOpenChange={(state) => {
        if (!setUserActive.isPending) onOpenChange(state)
      }}
      handleConfirm={handleConfirm}
      disabled={setUserActive.isPending}
      title={willActivate ? tr('Activate user') : tr('Deactivate user')}
      desc={
        willActivate
          ? tr('{fullName} will be able to sign in again.', { fullName: currentRow.fullName })
          : tr('{fullName} will be signed out everywhere and will not be able to sign in until you activate the account again.', { fullName: currentRow.fullName })
      }
      confirmText={
        <>
          {setUserActive.isPending && <Loader2 className='me-2 h-4 w-4 animate-spin' />}
          {willActivate ? tr('Activate') : tr('Deactivate')}
        </>
      }
      destructive={!willActivate}
    />
  )
}
