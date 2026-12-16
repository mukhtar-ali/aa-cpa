import { tr } from '@/i18n/tr'
import { useState } from 'react'
import { type Table } from '@tanstack/react-table'
import { AlertTriangle } from 'lucide-react'
import { toast } from 'sonner'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import type { JobModel } from '@repo/shared'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { useDeleteJob } from '../hooks/use-jobs'
import { useSingleFlight } from '@/hooks/use-single-flight'

type JobsMultiDeleteDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  table: Table<JobModel>
}

const CONFIRM_WORD = 'DELETE'

export function JobsMultiDeleteDialog({ open, onOpenChange, table }: JobsMultiDeleteDialogProps) {
  const [value, setValue] = useState('')
  const deleteJob = useDeleteJob()
  const selectedRows = table.getFilteredSelectedRowModel().rows

  const handleDelete = useSingleFlight(async () => {
    if (value.trim() !== CONFIRM_WORD) {
      toast.error(tr('Please type "{CONFIRM_WORD}" to confirm.', { CONFIRM_WORD }))
      return
    }

    await Promise.all(selectedRows.map((row) => deleteJob.mutateAsync(row.original.id)))
    setValue('')
    table.resetRowSelection()
    onOpenChange(false)
  })

  return (
    <ConfirmDialog
      open={open}
      onOpenChange={(state) => {
        if (!deleteJob.isPending) {
          onOpenChange(state)
          if (!state) setValue('')
        }
      }}
      handleConfirm={handleDelete}
      disabled={value.trim() !== CONFIRM_WORD || deleteJob.isPending}
      title={
        <span className='text-destructive'>
          <AlertTriangle className='me-1 inline-block stroke-destructive' size={18} />{' '}{tr('Delete job postings: {count}', { count: selectedRows.length })}
        </span>
      }
      desc={
        <div className='flex flex-col gap-4'>
          <p className='mb-2'>
            {tr('Are you sure you want to delete the selected job postings?')}{' '}<br />
            {tr('Existing applications for these postings will be kept. This action cannot be undone.')}
          </p>

          <Label className='my-4 flex flex-col items-start gap-1.5'>
            <span>{tr('Confirm by typing "{CONFIRM_WORD}":', { CONFIRM_WORD })}</span>
            <Input
              value={value}
              onChange={(e) => setValue(e.target.value)}
              placeholder={tr('Type "{CONFIRM_WORD}" to confirm.', { CONFIRM_WORD })}
              disabled={deleteJob.isPending}
            />
          </Label>

          <Alert variant='destructive'>
            <AlertTitle>{tr('Warning!')}</AlertTitle>
            <AlertDescription>{tr('This operation cannot be rolled back. Please be certain before proceeding.')}</AlertDescription>
          </Alert>
        </div>
      }
      confirmText={deleteJob.isPending ? tr('Deleting...') : tr('Delete')}
      destructive
    />
  )
}
