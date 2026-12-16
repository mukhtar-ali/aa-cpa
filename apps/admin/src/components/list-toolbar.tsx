import { X } from 'lucide-react'
import { tr } from '@/i18n/tr'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'

type ListToolbarProps = {
  /** The search box, then the filters. */
  children: React.ReactNode
  /** Given while a search or filter is on: offers to clear them all. */
  onClear?: () => void
  /** At the far end: the item count, or the column picker. */
  end?: React.ReactNode
  className?: string
}

/** The row above every list. */
export function ListToolbar({ children, onClear, end, className }: ListToolbarProps) {
  return (
    <div className={cn('flex flex-wrap items-center gap-2', className)}>
      {children}
      {onClear && (
        <Button type='button' variant='ghost' onClick={onClear}>
          {tr('Clear filters')}
          <X className='size-4' />
        </Button>
      )}
      {end && <div className='ms-auto flex items-center gap-2'>{end}</div>}
    </div>
  )
}
