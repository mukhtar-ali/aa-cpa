import { tr, trAny } from '@/i18n/tr'
import { useAreaAccess } from '@/hooks/use-area-access'
import { type Row } from '@tanstack/react-table'
import { Pencil, Trash2 } from 'lucide-react'
import { RowAction } from '@/components/row-action'
import { type JobModel } from '@repo/shared'
import { useJobsContext } from './jobs-provider'

type DataTableRowActionsProps = {
  row: Row<JobModel>
}

export function DataTableRowActions({ row }: DataTableRowActionsProps) {
  const { setOpen, setCurrentRow } = useJobsContext()
  // ADM-06: only the actions the API will accept.
  const access = useAreaAccess('careers')
  const canEdit = access.update
  const canDelete = access.delete && access.canChange(row.original.isPublished)
  if (!canEdit && !canDelete) return null

  return (
    <div className='flex justify-end gap-1'>
      {canEdit && (
        <RowAction
          icon={Pencil}
          label={tr('Edit {noun}', { noun: trAny('job posting') })}
          onClick={() => {
            setCurrentRow(row.original)
            setOpen('edit')
          }}
        />
      )}
      {canDelete && (
        <RowAction
          icon={Trash2}
          destructive
          label={tr('Delete {noun}', { noun: trAny('job posting') })}
          onClick={() => {
            setCurrentRow(row.original)
            setOpen('delete')
          }}
        />
      )}
    </div>
  )
}
