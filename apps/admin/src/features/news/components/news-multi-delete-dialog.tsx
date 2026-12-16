import { tr } from '@/i18n/tr'
import { useState } from 'react'
import { type Table } from '@tanstack/react-table'
import { AlertTriangle } from 'lucide-react'
import { toast } from 'sonner'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import type { NewsModel } from '@repo/shared'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { useDeleteNews } from '../hooks/use-news'
import { useSingleFlight } from '@/hooks/use-single-flight'

type NewsMultiDeleteDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  table: Table<NewsModel>
}

const CONFIRM_WORD = 'DELETE'

export function NewsMultiDeleteDialog({ open, onOpenChange, table }: NewsMultiDeleteDialogProps) {
  const [value, setValue] = useState('')
  const deleteNews = useDeleteNews()
  const selectedRows = table.getFilteredSelectedRowModel().rows

  const handleDelete = useSingleFlight(async () => {
    if (value.trim() !== CONFIRM_WORD) {
      toast.error(tr('Please type "{CONFIRM_WORD}" to confirm.', { CONFIRM_WORD }))
      return
    }

    await Promise.all(selectedRows.map((row) => deleteNews.mutateAsync(row.original.id)))
    setValue('')
    table.resetRowSelection()
    onOpenChange(false)
  })

  return (
    <ConfirmDialog
      open={open}
      onOpenChange={(state) => {
        if (!deleteNews.isPending) {
          onOpenChange(state)
          if (!state) setValue('')
        }
      }}
      handleConfirm={handleDelete}
      disabled={value.trim() !== CONFIRM_WORD || deleteNews.isPending}
      title={
        <span className='text-destructive'>
          <AlertTriangle className='me-1 inline-block stroke-destructive' size={18} />{' '}{tr('Delete articles: {count}', { count: selectedRows.length })}
        </span>
      }
      desc={
        <div className='flex flex-col gap-4'>
          <p className='mb-2'>
            {tr('Are you sure you want to delete the selected articles?')}{' '}<br />
            {tr('This action cannot be undone.')}
          </p>

          <Label className='my-4 flex flex-col items-start gap-1.5'>
            <span>{tr('Confirm by typing "{CONFIRM_WORD}":', { CONFIRM_WORD })}</span>
            <Input
              value={value}
              onChange={(e) => setValue(e.target.value)}
              placeholder={tr('Type "{CONFIRM_WORD}" to confirm.', { CONFIRM_WORD })}
              disabled={deleteNews.isPending}
            />
          </Label>

          <Alert variant='destructive'>
            <AlertTitle>{tr('Warning!')}</AlertTitle>
            <AlertDescription>{tr('This operation cannot be rolled back. Please be certain before proceeding.')}</AlertDescription>
          </Alert>
        </div>
      }
      confirmText={deleteNews.isPending ? tr('Deleting...') : tr('Delete')}
      destructive
    />
  )
}
