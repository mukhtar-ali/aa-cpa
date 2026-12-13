import { tr } from '@/i18n/tr'
import { useAreaAccess } from '@/hooks/use-area-access'
import { useState } from 'react'
import { ArrowUpDown, Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { JobsReorderDialog } from './jobs-reorder-dialog'
import { useJobsContext } from './jobs-provider'

export function JobsPrimaryButtons() {
  const { setOpen } = useJobsContext()
  const [reorderOpen, setReorderOpen] = useState(false)
  // ADM-06: a view-only user saw Add, which the API then refused.
  const access = useAreaAccess('careers')
  const canCreate = access.create
  // The order is what visitors see, so reordering also takes Publish.
  const canReorder = access.update && access.publish
  if (!canCreate && !canReorder) return null
  return (
    <div className='flex gap-2'>
      {canReorder && (
        <Button variant='outline' className='gap-1' onClick={() => setReorderOpen(true)}>
          <span>{tr('Reorder')}</span> <ArrowUpDown size={16} />
        </Button>
      )}
      {canCreate && (
        <Button className='gap-1' onClick={() => setOpen('add')}>
          <span>{tr('Add job posting')}</span> <Plus size={18} />
        </Button>
      )}
      {canReorder && <JobsReorderDialog open={reorderOpen} onOpenChange={setReorderOpen} />}
    </div>
  )
}
