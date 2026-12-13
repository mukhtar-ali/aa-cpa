import { tr } from '@/i18n/tr'
import { useAreaAccess } from '@/hooks/use-area-access'
import { useState } from 'react'
import { type Table } from '@tanstack/react-table'
import { Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import type { NewsModel } from '@repo/shared'
import { DataTableBulkActions as BulkActionsToolbar } from '@/components/data-table'
import { NewsMultiDeleteDialog } from './news-multi-delete-dialog'

type NewsBulkActionsProps = {
  table: Table<NewsModel>
}

export function NewsBulkActions({ table }: NewsBulkActionsProps) {
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)
  const access = useAreaAccess('news')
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
              aria-label={tr('Delete selected articles')}
              title={tr('Delete selected articles')}
            >
              <Trash2 />
              <span className='sr-only'>{tr('Delete selected articles')}</span>
            </Button>
          </TooltipTrigger>
          <TooltipContent>
            <p>{tr('Delete selected articles')}</p>
          </TooltipContent>
        </Tooltip>
      </BulkActionsToolbar>

      <NewsMultiDeleteDialog table={table} open={showDeleteConfirm} onOpenChange={setShowDeleteConfirm} />
    </>
  )
}
