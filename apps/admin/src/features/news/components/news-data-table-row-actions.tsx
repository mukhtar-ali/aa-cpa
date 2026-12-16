import { tr, trAny } from '@/i18n/tr'
import { useAreaAccess } from '@/hooks/use-area-access'
import { type Row } from '@tanstack/react-table'
import { Pencil, Trash2 } from 'lucide-react'
import { RowAction } from '@/components/row-action'
import type { NewsModel } from '@repo/shared'
import { useNewsContext } from './news-provider'

type DataTableRowActionsProps = {
  row: Row<NewsModel>
}

export function DataTableRowActions({ row }: DataTableRowActionsProps) {
  const { setOpen, setCurrentRow } = useNewsContext()
  const access = useAreaAccess('news')
  const canDelete = access.delete && access.canChange(row.original.isPublished)
  if (!access.update && !canDelete) return null

  return (
    <div className='flex justify-end gap-1'>
      {access.update && (
        <RowAction
          icon={Pencil}
          label={tr('Edit {noun}', { noun: trAny('article') })}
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
          label={tr('Delete {noun}', { noun: trAny('article') })}
          onClick={() => {
            setCurrentRow(row.original)
            setOpen('delete')
          }}
        />
      )}
    </div>
  )
}
