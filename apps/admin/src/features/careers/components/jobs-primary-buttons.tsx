import { useState } from 'react'
import { ArrowUpDown, Plus } from 'lucide-react'
import { PermissionEnum } from '@repo/shared'
import { Button } from '@/components/ui/button'
import { useHasPermission } from '@/hooks/use-has-permission'
import { JobsReorderDialog } from './jobs-reorder-dialog'
import { useJobsContext } from './jobs-provider'

export function JobsPrimaryButtons() {
  const { setOpen } = useJobsContext()
  const [reorderOpen, setReorderOpen] = useState(false)
  // ADM-06: a view-only user saw Add, which the API then refused.
  const canCreate = useHasPermission(PermissionEnum.AdminPortalCareersCreate)
  const canUpdate = useHasPermission(PermissionEnum.AdminPortalCareersUpdate)
  if (!canCreate && !canUpdate) return null
  return (
    <div className='flex gap-2'>
      {canUpdate && (
        <Button variant='outline' className='space-x-1' onClick={() => setReorderOpen(true)}>
          <span>Reorder</span> <ArrowUpDown size={16} />
        </Button>
      )}
      {canCreate && (
        <Button className='space-x-1' onClick={() => setOpen('add')}>
          <span>Add Job Posting</span> <Plus size={18} />
        </Button>
      )}
      {canUpdate && <JobsReorderDialog open={reorderOpen} onOpenChange={setReorderOpen} />}
    </div>
  )
}
