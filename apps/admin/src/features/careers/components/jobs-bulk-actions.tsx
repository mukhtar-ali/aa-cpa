import { tr } from '@/i18n/tr'
import { useAreaAccess } from '@/hooks/use-area-access'
import { useState } from 'react'
import { type Table } from '@tanstack/react-table'
import { Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { type JobModel } from '@repo/shared'
import { DataTableBulkActions as BulkActionsToolbar } from '@/components/data-table'
import { JobsMultiDeleteDialog } from './jobs-multi-delete-dialog'

type JobsBulkActionsProps = {
  table: Table<JobModel>
}

export function JobsBulkActions({ table }: JobsBulkActionsProps) {
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)
  // ADM-06: the only bulk action is delete; hide the toolbar for users who may not delete.
  const access = useAreaAccess('careers')
  const selected = table.getFilteredSelectedRowModel().rows
  if (!access.delete || !selected.every((row) => access.canChange(row.original.isPublished))) return null

  return (
    <>
      <BulkActionsToolbar table={table}>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant='destructive'
              size='icon'
              onClick={() => setShowDeleteConfirm(true)}
              className='size-8'
              aria-label={tr('Delete selected job postings')}
              title={tr('Delete selected job postings')}
            >
              <Trash2 />
              <span className='sr-only'>{tr('Delete selected job postings')}</span>
            </Button>
          </TooltipTrigger>
          <TooltipContent>
            <p>{tr('Delete selected job postings')}</p>
          </TooltipContent>
        </Tooltip>
      </BulkActionsToolbar>

      <JobsMultiDeleteDialog table={table} open={showDeleteConfirm} onOpenChange={setShowDeleteConfirm} />
    </>
  )
}
