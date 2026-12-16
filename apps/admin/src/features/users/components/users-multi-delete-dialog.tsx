'use client'

import { tr } from '@/i18n/tr'
import { useState } from 'react'
import { type Table } from '@tanstack/react-table'
import { AlertTriangle } from 'lucide-react'
import { toast } from 'sonner'
import type { AdminViewUserModel } from '@repo/shared'
import { useAuthStore } from '@/stores/auth-store'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { useBulkDeleteUsers } from '../hooks/use-users'
import { useSingleFlight } from '@/hooks/use-single-flight'

type UserMultiDeleteDialogProps<TData> = {
  open: boolean
  onOpenChange: (open: boolean) => void
  table: Table<TData>
}

const CONFIRM_WORD = 'DELETE'

export function UsersMultiDeleteDialog<TData>({
  open,
  onOpenChange,
  table,
}: UserMultiDeleteDialogProps<TData>) {
  const [value, setValue] = useState('')

  const bulkDelete = useBulkDeleteUsers()
  const currentUser = useAuthStore((state) => state.auth.user)

  const selectedRows = table.getFilteredSelectedRowModel().rows

  const handleDelete = useSingleFlight(async () => {
    if (value.trim() !== CONFIRM_WORD) {
      toast.error(tr('Please type "{CONFIRM_WORD}" to confirm.', { CONFIRM_WORD }))
      return
    }

    // The API refuses to delete your own account, so leave your own row out and say so.
    const targets = selectedRows
      .map((row) => row.original as AdminViewUserModel)
      .filter((user) => user.id !== currentUser?.id)
    if (targets.length < selectedRows.length) {
      toast.info(tr('Your own account was skipped: you cannot delete yourself.'))
    }

    onOpenChange(false)
    setValue('')
    if (targets.length === 0) return

    try {
      await bulkDelete.mutateAsync(targets.map((user) => user.id))
    } finally {
      table.resetRowSelection()
    }
  })

  return (
    <ConfirmDialog
      open={open}
      onOpenChange={onOpenChange}
      handleConfirm={handleDelete}
      disabled={value.trim() !== CONFIRM_WORD || bulkDelete.isPending}
      title={
        <span className='text-destructive'>
          <AlertTriangle
            className='me-1 inline-block stroke-destructive'
            size={18}
          />{' '}
          {tr('Delete users: {count}', { count: selectedRows.length })}
        </span>
      }
      desc={
        <div className='flex flex-col gap-4'>
          <p className='mb-2'>
            {tr('Are you sure you want to delete the selected users?')}{' '}<br />
            {tr('This action cannot be undone.')}
          </p>

          <Label className='my-4 flex flex-col items-start gap-1.5'>
            <span className=''>{tr('Confirm by typing "{CONFIRM_WORD}":', { CONFIRM_WORD })}</span>
            <Input
              value={value}
              onChange={(e) => setValue(e.target.value)}
              placeholder={tr('Type "{CONFIRM_WORD}" to confirm.', { CONFIRM_WORD })}
            />
          </Label>

          <Alert variant='destructive'>
            <AlertTitle>{tr('Warning!')}</AlertTitle>
            <AlertDescription>
              {tr('Please be careful, this operation can not be rolled back.')}
            </AlertDescription>
          </Alert>
        </div>
      }
      confirmText={tr('Delete')}
      destructive
    />
  )
}
