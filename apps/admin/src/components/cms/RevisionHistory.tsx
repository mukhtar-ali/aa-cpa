import { useState } from 'react'
import { useMutation, useQueries, useQuery, useQueryClient } from '@tanstack/react-query'
import { History } from 'lucide-react'
import { toast } from 'sonner'
import type { RevisionSummaryModel } from '@repo/shared'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { EmptyState } from '@/components/empty-state'
import { LoadError } from '@/components/load-error'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Skeleton } from '@/components/ui/skeleton'
import { formatDateTime } from '@/i18n/format'
import { useLanguage } from '@/i18n/language-context'
import { useT } from '@/i18n/use-t'
import { apiErrorMessage } from '@/lib/api-error'
import { diffVersions } from '@/lib/revision-diff'
import { getRevision, getRevisions, restoreRevision } from '@/lib/revisions-api'

type Props = {
  /** Section type, e.g. `legal-privacy`. */
  type: string
  /** Whether this user may save, which restoring is. */
  canRestore: boolean
  /** The form has changes that a restore would throw away. */
  unsaved: boolean
  onRestored: (data: unknown) => void
}

/** "History" on a legal page or the pricing: the saved versions, what changed between two, and going back. */
export function RevisionHistory(props: Props) {
  const t = useT()
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button type='button' variant='outline' onClick={() => setOpen(true)} data-testid={`history-${props.type}`}>
        <History className='size-4' />
        {t('history.button')}
      </Button>
      {open && <HistoryDialog {...props} onClose={() => setOpen(false)} />}
    </>
  )
}

function HistoryDialog({ type, canRestore, unsaved, onRestored, onClose }: Props & { onClose: () => void }) {
  const t = useT()
  const language = useLanguage()
  const queryClient = useQueryClient()
  const [picked, setPicked] = useState<string[]>([])
  const [restoring, setRestoring] = useState<RevisionSummaryModel | null>(null)
  const list = useQuery({ queryKey: ['revisions', type], queryFn: () => getRevisions(type), refetchOnMount: 'always' })
  const items = list.data ?? []
  const date = (row: RevisionSummaryModel) => formatDateTime(row.createdAt, language, true)

  // Older first, whatever order they were ticked in.
  const chosen = items.filter((row) => picked.includes(row.id)).reverse()
  const versions = useQueries({
    queries: chosen.map((row) => ({ queryKey: ['revision', type, row.id], queryFn: () => getRevision(type, row.id) })),
  })
  const [older, newer] = versions.map((version) => version.data)
  const changes = chosen.length === 2 && older && newer ? diffVersions(older.data, newer.data) : null

  const toggle = (id: string, checked: boolean) =>
    // A third tick replaces the earliest one.
    setPicked((current) => (checked ? [...current, id].slice(-2) : current.filter((other) => other !== id)))

  const restore = useMutation({
    mutationFn: (id: string) => restoreRevision(type, id),
    onSuccess: ({ data }) => {
      setRestoring(null)
      onRestored(data)
      void queryClient.invalidateQueries({ queryKey: ['revisions', type] })
      toast.success(t('history.restored'))
      onClose()
    },
    onError: (err: unknown) => {
      setRestoring(null)
      toast.error(apiErrorMessage(err, t('history.restoreFailed')))
    },
  })

  return (
    <Dialog open onOpenChange={(next) => !next && onClose()}>
      <DialogContent className='max-h-[85vh] overflow-y-auto sm:max-w-3xl'>
        <DialogHeader className='text-start'>
          <DialogTitle>{t('history.title')}</DialogTitle>
          <DialogDescription>{t('history.help')}</DialogDescription>
        </DialogHeader>

        {list.isLoading ? (
          <Skeleton className='h-32 w-full' />
        ) : list.error ? (
          <LoadError error={list.error} onRetry={() => void list.refetch()} />
        ) : items.length === 0 ? (
          <EmptyState title={t('history.empty')} />
        ) : (
          <ul className='max-h-64 divide-y overflow-y-auto rounded-md border' aria-label={t('history.title')}>
            {items.map((row, index) => {
              const source = items.find((other) => other.id === row.restoredFromId)
              return (
                <li key={row.id} className='flex flex-wrap items-center gap-3 p-2 text-sm'>
                  <Checkbox
                    aria-label={t('history.pick', { date: date(row) })}
                    checked={picked.includes(row.id)}
                    onCheckedChange={(checked) => toggle(row.id, checked === true)}
                  />
                  <span className='min-w-0 flex-1'>
                    <span className='block'>{date(row)}</span>
                    <span className='block text-xs text-muted-foreground'>
                      <bdi>{row.actorName ?? t('history.beforeHistory')}</bdi>
                      {row.restoredFromId && (
                        <span> · {source ? t('history.restoredFrom', { date: date(source) }) : t('history.restoredFromOld')}</span>
                      )}
                    </span>
                  </span>
                  {index === 0 ? (
                    <Badge variant='secondary'>{t('history.current')}</Badge>
                  ) : (
                    canRestore && (
                      <Button type='button' size='sm' variant='outline' aria-label={t('history.restoreOne', { date: date(row) })} onClick={() => setRestoring(row)}>
                        {t('history.restore')}
                      </Button>
                    )
                  )}
                </li>
              )
            })}
          </ul>
        )}

        <section className='flex flex-col gap-3' aria-live='polite'>
          {chosen.length < 2 ? (
            items.length > 1 && <p className='text-sm text-muted-foreground'>{t('history.pickTwo')}</p>
          ) : !changes ? (
            <Skeleton className='h-24 w-full' />
          ) : (
            <>
              <h3 className='text-sm font-semibold'>{t('history.changes', { from: date(chosen[0]), to: date(chosen[1]) })}</h3>
              <p className='text-xs text-muted-foreground'>{t('history.legend')}</p>
              {changes.length === 0 && <p className='text-sm'>{t('history.same')}</p>}
              {changes.map((change) => (
                <div key={`${change.path}-${change.language}`} className='rounded-md border p-2 text-sm'>
                  <p className='text-xs text-muted-foreground'>
                    <bdi dir='ltr'>{change.path}</bdi>
                    {change.language && <span> · {t(change.language === 'ar' ? 'history.arabic' : 'history.english')}</span>}
                  </p>
                  <p className='whitespace-pre-wrap [overflow-wrap:anywhere]' dir={change.language === 'ar' ? 'rtl' : 'auto'} lang={change.language}>
                    {change.parts.map((part, index) =>
                      part.added ? (
                        <ins key={index} className='mx-0.5 bg-green-100 text-green-900 underline dark:bg-green-900/40 dark:text-green-100'>
                          {part.value}
                        </ins>
                      ) : part.removed ? (
                        <del key={index} className='mx-0.5 bg-red-100 text-red-900 line-through dark:bg-red-900/40 dark:text-red-100'>
                          {part.value}
                        </del>
                      ) : (
                        <span key={index}>{part.value}</span>
                      )
                    )}
                  </p>
                </div>
              ))}
            </>
          )}
        </section>

        <ConfirmDialog
          open={Boolean(restoring)}
          onOpenChange={(next) => !next && setRestoring(null)}
          title={t('history.confirmTitle', { date: restoring ? date(restoring) : '' })}
          desc={unsaved ? t('history.confirmUnsaved') : t('history.confirmBody')}
          cancelBtnText={t('common.cancel')}
          confirmText={t('history.restore')}
          isLoading={restore.isPending}
          handleConfirm={() => restoring && restore.mutate(restoring.id)}
        />
      </DialogContent>
    </Dialog>
  )
}
