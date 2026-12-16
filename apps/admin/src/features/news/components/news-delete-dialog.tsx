import { tr } from '@/i18n/tr'
import { useState } from 'react'
import { AlertTriangle, Loader2 } from 'lucide-react'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import type { NewsModel } from '@repo/shared'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { useDeleteNews } from '../hooks/use-news'
import { useSingleFlight } from '@/hooks/use-single-flight'

type NewsDeleteDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  currentRow: NewsModel
}

export function NewsDeleteDialog({ open, onOpenChange, currentRow }: NewsDeleteDialogProps) {
  const [value, setValue] = useState('')
  const deleteNews = useDeleteNews()
  const confirmSlug = currentRow.slug || currentRow.title?.en || currentRow.id

  const handleDelete = useSingleFlight(async () => {
    if (value.trim() !== confirmSlug) return

    try {
      await deleteNews.mutateAsync(currentRow.id)
      setValue('')
      onOpenChange(false)
    } catch {
      // Error handled by mutation hook
    }
  })

  const isLoading = deleteNews.isPending

  return (
    <ConfirmDialog
      open={open}
      onOpenChange={(state) => {
        if (!isLoading) {
          onOpenChange(state)
          setValue('')
        }
      }}
      handleConfirm={handleDelete}
      disabled={value.trim() !== confirmSlug || isLoading}
      title={
        <span className='text-destructive'>
          <AlertTriangle className='me-1 inline-block stroke-destructive' size={18} />{' '}{tr('Delete article')}
        </span>
      }
      desc={
        <div className='flex flex-col gap-4'>
          <p className='mb-2'>
            {tr('Are you sure you want to delete')}{' '}<span className='font-bold'>{currentRow.title?.en || confirmSlug}</span>?
            <br />
            {tr('This action cannot be undone.')}
          </p>

          <Label className='my-2'>
            {tr('Type')}{' '}<span className='font-mono'>{confirmSlug}</span>{' '}{tr('to confirm:')}
            <Input
              value={value}
              onChange={(e) => setValue(e.target.value)}
              placeholder={confirmSlug}
              disabled={isLoading}
              autoComplete='off'
            />
          </Label>

          <Alert variant='destructive'>
            <AlertTitle>{tr('Warning!')}</AlertTitle>
            <AlertDescription>
              {tr('This operation cannot be rolled back. Please be certain before proceeding.')}
            </AlertDescription>
          </Alert>
        </div>
      }
      confirmText={
        <>
          {isLoading && <Loader2 className='size-4 animate-spin' />}
          {isLoading ? tr('Deleting...') : tr('Delete')}
        </>
      }
      destructive
    />
  )
}
