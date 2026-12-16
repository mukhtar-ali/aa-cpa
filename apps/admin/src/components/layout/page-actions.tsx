import { useContext } from 'react'
import { createPortal } from 'react-dom'
import { PageActionsSlot } from '@/components/layout/page-actions-slot'
import { useIsTabShown } from '@/components/ui/tabs'

/**
 * Puts a list's own buttons ("Add", "Reorder") in the page's title row, where every page has them. Lists in a tab that
 * is not shown offer nothing.
 */
export function PageActions({ children }: { children: React.ReactNode }) {
  const slot = useContext(PageActionsSlot)
  const shown = useIsTabShown()
  if (!shown) return null
  if (slot === undefined) return <div className='flex justify-end gap-2'>{children}</div>
  return slot && createPortal(children, slot)
}
