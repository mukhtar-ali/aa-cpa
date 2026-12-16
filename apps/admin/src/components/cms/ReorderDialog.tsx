import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { SortableList } from '@/components/cms/SortableList'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue, SelectGroup } from '@/components/ui/select'
import { useSingleFlight } from '@/hooks/use-single-flight'
import { apiErrorMessage } from '@/lib/api-error'
import { useT } from '@/i18n/use-t'

export type ReorderItem = { id: string; isPublished?: boolean }

export interface ReorderDialogProps<T extends ReorderItem> {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  /** Query key of the dialog's own fresh copy of the list. */
  queryKey: readonly unknown[]
  /** Every item, published or not, in the saved order. */
  load: () => Promise<T[]>
  /** Saves the order; `expected` is the order as loaded, so the API can refuse it when someone changed it meanwhile. */
  save: (items: Array<{ id: string; order: number }>, expected: string[]) => Promise<unknown>
  renderLabel: (item: T) => React.ReactNode
  /** Lists ordered per page (FAQs): the page an item belongs to. The dialog first asks which page to order. */
  scopeOf?: (item: T) => string
  scopeLabel?: (scope: string) => string
  onSaved?: () => void
}

/**
 * Puts a collection in the order the public site shows it (feature 005, Story 2): drag a row by its handle, use the
 * keyboard, or the arrows. Unpublished items are listed too, marked as drafts, so they keep their place. Nothing
 * changes until Save; if someone else changed the order meanwhile, their order is reloaded instead of overwritten.
 */
export function ReorderDialog<T extends ReorderItem>(props: ReorderDialogProps<T>) {
  return (
    <Dialog open={props.open} onOpenChange={props.onOpenChange}>
      <DialogContent className='sm:max-w-xl'>{props.open && <Body {...props} onClose={() => props.onOpenChange(false)} />}</DialogContent>
    </Dialog>
  )
}

function isConflict(err: unknown) {
  return (err as { response?: { status?: number } } | null)?.response?.status === 409
}

function Body<T extends ReorderItem>({
  title,
  queryKey,
  load,
  save,
  renderLabel,
  scopeOf,
  scopeLabel,
  onSaved,
  onClose,
}: ReorderDialogProps<T> & { onClose: () => void }) {
  const t = useT()
  const { data, isLoading, isError, refetch } = useQuery({ queryKey: [...queryKey, 'for-order'], queryFn: load, staleTime: 0 })
  const [changed, setChanged] = useState<T[] | null>(null)
  const [conflict, setConflict] = useState(false)
  const [saving, setSaving] = useState(false)

  const scopes = scopeOf ? [...new Set((data ?? []).map(scopeOf))] : []
  const [chosenScope, setScope] = useState<string | null>(null)
  const scope = scopeOf ? (chosenScope && scopes.includes(chosenScope) ? chosenScope : scopes[0] ?? null) : null
  const loaded = (data ?? []).filter((item) => !scopeOf || scopeOf(item) === scope)
  const list = changed ?? loaded

  const submit = useSingleFlight(async () => {
    if (!changed) return
    setSaving(true)
    try {
      await save(
        changed.map((item, index) => ({ id: item.id, order: index })),
        loaded.map((item) => item.id)
      )
      toast.success(t('reorder.saved'))
      onSaved?.()
      onClose()
    } catch (err) {
      if (isConflict(err)) {
        setConflict(true)
        setChanged(null)
        await refetch()
      } else {
        toast.error(apiErrorMessage(err, t('reorder.saveFailed')))
      }
    } finally {
      setSaving(false)
    }
  })

  return (
    <>
      <DialogHeader>
        <DialogTitle>{title}</DialogTitle>
        <DialogDescription>{t('reorder.description')}</DialogDescription>
      </DialogHeader>
      {scopeOf && scopes.length > 0 && (
        <div className='flex flex-col gap-1.5'>
          <Label htmlFor='reorder-scope'>{t('reorder.scope')}</Label>
          <Select
            value={scope ?? undefined}
            onValueChange={(next) => {
              setScope(next)
              setChanged(null)
            }}
          >
            <SelectTrigger id='reorder-scope' className='w-full'>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                {scopes.map((value) => (
                  <SelectItem key={value} value={value}>
                    {scopeLabel ? scopeLabel(value) : value}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        </div>
      )}
      {conflict && (
        <p role='alert' className='rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-100'>
          {t('reorder.conflict')}
        </p>
      )}
      <div className='max-h-[60vh] overflow-y-auto pe-1'>
        {isLoading && <p className='py-6 text-center text-sm text-muted-foreground'>{t('common.loading')}</p>}
        {isError && <p className='py-6 text-center text-sm text-destructive'>{t('reorder.loadFailed')}</p>}
        {!isLoading && !isError && list.length === 0 && (
          <p className='py-6 text-center text-sm text-muted-foreground'>{t('reorder.empty')}</p>
        )}
        {list.length > 0 && (
          <SortableList
            items={list}
            onReorder={(_ids, next) => setChanged(next)}
            renderItem={(item) => (
              <div className='flex min-w-0 items-center gap-2'>
                <div className='min-w-0 flex-1 truncate text-sm font-medium' dir='auto'>
                  {renderLabel(item)}
                </div>
                {item.isPublished === false && <Badge variant='secondary'>{t('reorder.draft')}</Badge>}
              </div>
            )}
          />
        )}
      </div>
      <DialogFooter>
        <Button type='button' variant='outline' disabled={saving} onClick={onClose}>
          {t('common.cancel')}
        </Button>
        <Button type='button' disabled={!changed || saving} onClick={() => void submit()}>
          {saving && <Loader2 className='size-4 animate-spin' />}
          {saving ? t('reorder.saving') : t('reorder.save')}
        </Button>
      </DialogFooter>
    </>
  )
}
