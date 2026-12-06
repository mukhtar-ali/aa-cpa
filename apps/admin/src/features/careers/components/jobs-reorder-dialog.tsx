import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Loader2 } from 'lucide-react'
import type { JobModel } from '@repo/shared'
import { SortableList } from '@/components/cms/SortableList'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { useSingleFlight } from '@/hooks/use-single-flight'
import { displayTitle } from '@/lib/display-title'
import { getJobs } from '@/lib/careers-api'
import { useReorderJobs } from '../hooks/use-jobs'

type Props = { open: boolean; onOpenChange: (open: boolean) => void }

/**
 * Puts the job postings in the order the careers page shows them: drag a row by its handle, use the keyboard, or the
 * arrows. Nothing changes until Save (ADM-28).
 */
export function JobsReorderDialog({ open, onOpenChange }: Props) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className='sm:max-w-xl'>{open && <Body onClose={() => onOpenChange(false)} />}</DialogContent>
    </Dialog>
  )
}

function Body({ onClose }: { onClose: () => void }) {
  const { data, isLoading, isError } = useQuery({
    queryKey: ['jobs', 'for-order'],
    queryFn: () => getJobs({ pageNumber: 1, pageSize: 500 }),
  })
  const reorder = useReorderJobs()
  const [changed, setChanged] = useState<JobModel[] | null>(null)
  const list = changed ?? data?.items ?? []

  const save = useSingleFlight(async () => {
    if (!changed) return
    await reorder.mutateAsync(changed.map((job, index) => ({ id: job.id, order: index })))
    onClose()
  })

  return (
    <>
      <DialogHeader>
        <DialogTitle>Reorder job postings</DialogTitle>
        <DialogDescription>
          Drag a row by its handle (or focus the handle and use Space and the arrow keys) to change the order the careers
          page lists the postings in.
        </DialogDescription>
      </DialogHeader>
      <div className='max-h-[60vh] overflow-y-auto pe-1'>
        {isLoading && <p className='py-6 text-center text-sm text-muted-foreground'>Loading…</p>}
        {isError && <p className='py-6 text-center text-sm text-destructive'>Could not load the job postings.</p>}
        {!isLoading && !isError && list.length === 0 && (
          <p className='py-6 text-center text-sm text-muted-foreground'>There are no job postings to order yet.</p>
        )}
        {list.length > 0 && (
          <SortableList
            items={list}
            onReorder={(_ids, next) => setChanged(next)}
            renderItem={(job) => (
              <div className='min-w-0'>
                <p className='truncate text-sm font-medium'>{displayTitle(job.title, job.slug)}</p>
                <p className='truncate text-xs text-muted-foreground'>{job.isPublished ? 'Published' : 'Draft'}</p>
              </div>
            )}
          />
        )}
      </div>
      <DialogFooter>
        <Button type='button' variant='outline' disabled={reorder.isPending} onClick={onClose}>
          Cancel
        </Button>
        <Button type='button' disabled={!changed || reorder.isPending} onClick={() => void save()}>
          {reorder.isPending && <Loader2 className='me-2 h-4 w-4 animate-spin' />}
          {reorder.isPending ? 'Saving…' : 'Save order'}
        </Button>
      </DialogFooter>
    </>
  )
}
