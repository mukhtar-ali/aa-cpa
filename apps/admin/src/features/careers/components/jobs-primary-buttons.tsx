import { Plus } from 'lucide-react'
import { PermissionEnum } from '@repo/shared'
import { Button } from '@/components/ui/button'
import { useHasPermission } from '@/hooks/use-has-permission'
import { useJobsContext } from './jobs-provider'

export function JobsPrimaryButtons() {
  const { setOpen } = useJobsContext()
  // ADM-06: a view-only user saw Add, which the API then refused.
  const canCreate = useHasPermission(PermissionEnum.AdminPortalCareersCreate)
  if (!canCreate) return null
  return (
    <div className='flex gap-2'>
      <Button className='space-x-1' onClick={() => setOpen('add')}>
        <span>Add Job Posting</span> <Plus size={18} />
      </Button>
    </div>
  )
}
