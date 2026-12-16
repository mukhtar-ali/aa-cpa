import { SearchX } from 'lucide-react'
import { tr } from '@/i18n/tr'
import { EmptyState } from '@/components/empty-state'

type ListEmptyProps = {
  icon: React.ComponentType<{ className?: string }>
  title: string
  description?: string
  /** The "Add" button, for who may add. */
  action?: React.ReactNode
  /** A search or filter is on, so the list may not be empty at all: say that instead. */
  filtered?: boolean
}

/** What every list shows in place of its table when there is nothing to show. */
export function ListEmpty({ icon, title, description, action, filtered }: ListEmptyProps) {
  return (
    <div className='rounded-md border'>
      {filtered ? (
        <EmptyState icon={SearchX} title={tr('No matches')} description={tr('Try a different search or clear the filters.')} />
      ) : (
        <EmptyState icon={icon} title={title} description={description}>
          {action}
        </EmptyState>
      )}
    </div>
  )
}
