import { tr } from '@/i18n/tr'
import { type ColumnDef } from '@tanstack/react-table'
import { cn } from '@/lib/utils'
import { displayTitle, isEnglishMissing } from '@/lib/display-title'
import { publicationLabel, publicationStatus, statusVariant } from '@/lib/publication'
import { Checkbox } from '@/components/ui/checkbox'
import { Badge } from '@/components/ui/badge'
import type { NewsModel } from '@repo/shared'
import { DataTableColumnHeader } from '@/components/data-table'
import { LongText } from '@/components/long-text'
import { RowPreview } from '@/features/content/row-preview'
import { DataTableRowActions } from './news-data-table-row-actions'

export const newsColumns: ColumnDef<NewsModel>[] = [
  {
    id: 'select',
    header: ({ table }) => (
      <Checkbox
        checked={
          table.getIsAllPageRowsSelected() ||
          (table.getIsSomePageRowsSelected() && 'indeterminate')
        }
        onCheckedChange={(value) => table.toggleAllPageRowsSelected(!!value)}
        aria-label={tr('Select all')}
        className='translate-y-[2px]'
      />
    ),
    meta: {
      className: cn('max-md:sticky start-0 z-10 rounded-tl-[inherit]'),
    },
    cell: ({ row }) => (
      <Checkbox
        checked={row.getIsSelected()}
        onCheckedChange={(value) => row.toggleSelected(!!value)}
        aria-label={tr('Select row')}
        className='translate-y-[2px]'
      />
    ),
    enableSorting: false,
    enableHiding: false,
  },
  {
    id: 'title',
    accessorFn: (row) => displayTitle(row.title, row.slug),
    header: ({ column }) => <DataTableColumnHeader column={column} title={tr('Title')} />,
    cell: ({ row }) => (
      <div>
        <div className='flex items-center gap-2'>
          <LongText className='max-w-56 font-medium'>{row.getValue('title')}</LongText>
          {isEnglishMissing(row.original.title) && <Badge variant='outline'>{tr('English missing')}</Badge>}
        </div>
        <p className='text-xs text-muted-foreground'>/{row.original.slug}</p>
      </div>
    ),
    meta: {
      className: cn(
        'drop-shadow-[0_1px_2px_rgb(0_0_0_/_0.1)] dark:drop-shadow-[0_1px_2px_rgb(255_255_255_/_0.1)]',
        'ps-0.5 max-md:sticky start-6 @4xl/content:table-cell @4xl/content:drop-shadow-none'
      ),
    },
    enableHiding: false,
  },
  {
    id: 'status',
    accessorFn: (row) => publicationStatus(row),
    header: ({ column }) => <DataTableColumnHeader column={column} title={tr('Status')} />,
    cell: ({ row }) => (
      <div className='flex items-center gap-2'>
        <Badge variant={statusVariant(publicationStatus(row.original))}>{publicationLabel[publicationStatus(row.original)]}</Badge>
        {row.original.isFeatured && <Badge variant='outline'>{tr('Featured')}</Badge>}
      </div>
    ),
    filterFn: (row, id, value: string[]) => value.includes(row.getValue(id)),
  },
  {
    id: 'actions',
    cell: ({ row }) => (
      <div className='flex items-center justify-end gap-1'>
        <RowPreview kind='article' slug={row.original.slug} />
        <DataTableRowActions row={row} />
      </div>
    ),
  },
]
