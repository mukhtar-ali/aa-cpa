import { tr } from '@/i18n/tr'
import { useBlocker } from '@tanstack/react-router'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { hasUnsavedChanges, shouldAskBeforeLeaving, useUnsavedStore } from '@/stores/unsaved-store'

/**
 * ADM-14: leaving a page (sidebar, links, back) with unsaved changes asks first, and reload or closing the tab gets
 * the browser's own warning. Changing only the search part of the same page (tabs kept in the address) is not
 * leaving: tab contents stay mounted, so nothing is lost there.
 */
export function UnsavedChangesGuard() {
  const clear = useUnsavedStore((state) => state.clear)
  const blocker = useBlocker({
    shouldBlockFn: ({ current, next }) => shouldAskBeforeLeaving(current.pathname, next.pathname),
    enableBeforeUnload: () => hasUnsavedChanges(),
    withResolver: true,
  })

  return (
    <ConfirmDialog
      open={blocker.status === 'blocked'}
      onOpenChange={(open) => {
        if (!open && blocker.status === 'blocked') blocker.reset()
      }}
      title={tr('Leave without saving?')}
      desc={tr('You have changes that are not saved. If you leave this page they will be lost.')}
      cancelBtnText={tr('Stay on this page')}
      confirmText={tr('Leave and discard')}
      destructive
      handleConfirm={() => {
        if (blocker.status !== 'blocked') return
        clear()
        blocker.proceed()
      }}
    />
  )
}
