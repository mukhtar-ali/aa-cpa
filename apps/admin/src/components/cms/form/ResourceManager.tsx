import { getLanguage } from '@/i18n/current'
import { tr, trAny } from '@/i18n/tr'
import { useState } from 'react'
import { snapshot, useUnsavedChanges } from '@/hooks/use-unsaved-changes'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowUpDown, Loader2, Pencil, Plus, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { EmptyState } from '@/components/empty-state'
import { LoadError } from '@/components/load-error'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Skeleton } from '@/components/ui/skeleton'
import { useUploading } from '@/components/upload/upload-tracker'
import { ReorderDialog } from '@/components/cms/ReorderDialog'
import { PublishNote } from '@/components/publish-note'
import { useAreaAccess, type PermissionAreaKey } from '@/hooks/use-area-access'
import { useT } from '@/i18n/use-t'
import { apiErrorMessage } from '@/lib/api-error'
import { publicationLabel, publicationStatus, statusVariant } from '@/lib/publication'
import { ErrorSummary } from './ErrorSummary'
import { FieldsForm } from './FieldsForm'
import { serverErrors, toFormValue, validateForm, type FieldDef, type FormErrors, type FormValue } from './model'

type Item = { id: string; isPublished?: boolean; publishedAt?: string | Date | null }

export interface ResourceManagerProps<T extends Item> {
  /** Singular name, e.g. `author`. */
  noun: string
  /** The permission area of this list: decides which controls the signed-in user sees. */
  area: PermissionAreaKey
  queryKey: string
  fields: FieldDef[]
  schema?: Parameters<typeof validateForm>[2]
  list: () => Promise<T[]>
  create: (data: never) => Promise<unknown>
  update: (id: string, data: never) => Promise<unknown>
  remove: (id: string) => Promise<unknown>
  itemTitle: (item: T) => string
  itemDetail?: (item: T) => string
  /** Extra buttons for one row, e.g. preview. */
  itemActions?: (item: T) => React.ReactNode
  /** Ordered collections (feature 005, Story 2): a Reorder button for who may edit and publish. */
  reorder?: ReorderConfig<T>
}

export interface ReorderConfig<T extends Item> {
  title: string
  save: (items: Array<{ id: string; order: number }>, expected: string[]) => Promise<unknown>
  /** Lists ordered per page (FAQs): the page an item belongs to; the dialog asks which page first. */
  scopeOf?: (item: T) => string
  scopeLabel?: (scope: string) => string
}

/** The list of one content type with add, edit and delete. */
export function ResourceManager<T extends Item>({
  noun,
  area,
  queryKey,
  fields,
  schema,
  list,
  create,
  update,
  remove,
  itemTitle,
  itemDetail,
  itemActions,
  reorder,
}: ResourceManagerProps<T>) {
  const queryClient = useQueryClient()
  const access = useAreaAccess(area)
  // Types with a Published switch can be drafts; the others (authors, categories, departments) show once they exist.
  const draftable = fields.some((field) => field.name === 'isPublished')
  const isLive = (item: T | null | undefined) => Boolean(item && (!draftable || item.isPublished))
  // Without Publish the switch is not offered, and what is saved stays a draft.
  const shown = access.publish ? fields : fields.filter((field) => field.name !== 'isPublished')
  const { data: items, isLoading, error, refetch } = useQuery({ queryKey: [queryKey], queryFn: list })
  const [editing, setEditing] = useState<{ id: string | null; value: FormValue } | null>(null)
  const [errors, setErrors] = useState<FormErrors>({})
  const [deleting, setDeleting] = useState<T | null>(null)
  // ADM-14: the record as opened, to tell whether the form has unsaved changes; and an Edit/Add/Cancel that would
  // throw those changes away, waiting for confirmation.
  const [opened, setOpened] = useState('')
  const [pendingSwitch, setPendingSwitch] = useState<{ item: T | null } | 'close' | null>(null)
  const dirty = Boolean(editing) && snapshot(editing?.value) !== opened
  useUnsavedChanges(dirty)
  const uploading = useUploading()
  const refresh = () => queryClient.invalidateQueries({ queryKey: [queryKey] })
  const label = noun.charAt(0).toUpperCase() + noun.slice(1)
  const formId = `resource-form-${queryKey}`

  const openNow = (item: T | null) => {
    setErrors({})
    const value = toFormValue(fields, (item ?? {}) as FormValue)
    setOpened(snapshot(value))
    setEditing({ id: item?.id ?? null, value })
  }
  const open = (item: T | null) => (dirty ? setPendingSwitch({ item }) : openNow(item))
  const close = () => (dirty ? setPendingSwitch('close') : setEditing(null))

  const send = (id: string | null, payload: never) => (id ? update(id, payload) : create(payload))
  // The item being edited, to know whether it is on the website.
  const current = editing?.id ? items?.find((item) => item.id === editing.id) : null
  const maySave = editing ? access.canChange(isLive(current)) : false

  // English starts the sentence with the noun; Arabic has no capital to give it.
  const shownNoun = getLanguage() === 'ar' ? trAny(noun) : label

  const save = useMutation({
    mutationFn: ({ id, payload }: { id: string | null; payload: FormValue }) =>
      send(id, (draftable && !access.publish ? { ...payload, isPublished: false } : payload) as never),
    onSuccess: () => {
      void refresh()
      setEditing(null)
      toast.success(tr('{noun} saved', { noun: shownNoun }))
    },
    onError: (err: unknown) => {
      const found = serverErrors(err)
      const message = apiErrorMessage(err, tr('Could not save the {noun}', { noun: trAny(noun) }))
      setErrors(Object.keys(found).length ? found : { form: message })
      toast.error(message)
    },
  })

  const destroy = useMutation({
    mutationFn: (id: string) => remove(id),
    onSuccess: () => {
      void refresh()
      setDeleting(null)
      setEditing(null)
      toast.success(tr('{noun} deleted', { noun: shownNoun }))
    },
    onError: (err: unknown) => {
      setDeleting(null)
      toast.error(apiErrorMessage(err, tr('Could not delete the {noun}', { noun: trAny(noun) })))
    },
  })

  const submit = (event: React.FormEvent) => {
    event.preventDefault()
    if (!editing || !maySave) return
    const result = validateForm(fields, editing.value, schema)
    setErrors(result.errors)
    if (Object.keys(result.errors).length > 0) {
      toast.error(tr('Not saved: some fields need attention.'))
      return
    }
    save.mutate({ id: editing.id, payload: result.payload })
  }

  return (
    <div className='space-y-4' data-testid={`resource-${queryKey}`}>
      <div className='flex flex-wrap items-center justify-between gap-2'>
        <p className='text-sm text-muted-foreground'>
          {!isLoading && items ? tr('{count} total', { count: items.length }) : ''}
        </p>
        <div className='ms-auto flex gap-2'>
          {reorder && access.update && access.publish && (
            <ReorderButton
              config={reorder}
              queryKey={queryKey}
              list={list}
              itemTitle={itemTitle}
              disabled={!items?.length}
              onSaved={() => void refresh()}
            />
          )}
          {access.create && (
            <Button data-testid={`add-${queryKey}`} onClick={() => open(null)}>
              <Plus className='me-2 h-4 w-4' />
              {tr('Add {noun}', { noun: trAny(noun) })}
            </Button>
          )}
        </div>
      </div>

      {isLoading ? (
        <Skeleton className='h-32 w-full' />
      ) : error ? (
        <LoadError error={error} onRetry={() => void refetch()} />
      ) : !items?.length ? (
        <div className='rounded-md border'>
          <EmptyState
            title={tr('Nothing here yet')}
            description={access.create ? tr('Add your first {noun} to get started.', { noun: trAny(noun) }) : ''}
          >
            {access.create && (
              <Button size='sm' onClick={() => open(null)}>
                <Plus className='me-2 h-4 w-4' />
                {tr('Add {noun}', { noun: trAny(noun) })}
              </Button>
            )}
          </EmptyState>
        </div>
      ) : (
        <ul className='divide-y rounded-md border' data-testid={`list-${queryKey}`}>
          {items.map((item) => {
            const status = item.isPublished !== undefined ? publicationStatus(item) : null
            return (
              <li key={item.id} className='flex items-center justify-between gap-3 p-3'>
                <div className='min-w-0'>
                  <p className='truncate font-medium' dir='auto' data-content>{itemTitle(item) || tr('(untitled)')}</p>
                  {itemDetail && <p className='truncate text-xs text-muted-foreground' dir='auto'>{itemDetail(item)}</p>}
                </div>
                <div className='flex shrink-0 items-center gap-1'>
                  {status && (
                    <Badge variant={statusVariant(status)} className='me-1'>{publicationLabel[status]}</Badge>
                  )}
                  {itemActions?.(item)}
                  {access.update && (
                    <Button variant='ghost' size='icon' aria-label={tr('Edit {value}', { value: itemTitle(item) })} onClick={() => open(item)}>
                      <Pencil className='h-4 w-4' />
                    </Button>
                  )}
                  {access.delete && access.canChange(isLive(item)) && (
                    <Button
                      variant='ghost'
                      size='icon'
                      aria-label={tr('Delete {value}', { value: itemTitle(item) })}
                      className='text-destructive hover:text-destructive'
                      onClick={() => setDeleting(item)}
                    >
                      <Trash2 className='h-4 w-4' />
                    </Button>
                  )}
                </div>
              </li>
            )
          })}
        </ul>
      )}

      <Dialog
        open={Boolean(editing)}
        onOpenChange={(next) => {
          if (save.isPending) return
          if (!next) close()
        }}
      >
        <DialogContent className='sm:max-w-3xl'>
          <DialogHeader className='text-start'>
            <DialogTitle>{editing?.id ? tr('Edit {noun}', { noun: trAny(noun) }) : tr('New {noun}', { noun: trAny(noun) })}</DialogTitle>
            <DialogDescription className='sr-only'>
              {editing?.id ? tr('Edit {noun} details.', { noun: trAny(noun) }) : tr('Create a new {noun}.', { noun: trAny(noun) })}
            </DialogDescription>
          </DialogHeader>
          {editing && (
            <>
              <div className='max-h-[70vh] overflow-y-auto px-0.5 py-1'>
                <form id={formId} onSubmit={submit} noValidate className='space-y-4' data-testid={`form-${queryKey}`}>
                  {!maySave && <PublishNote />}
                  {maySave && draftable && !access.publish && <PublishNote kind='draft' />}
                  <FieldsForm fields={shown} value={editing.value} errors={errors} onChange={(value) => setEditing({ ...editing, value })} />
                  <ErrorSummary fields={fields} errors={errors} />
                </form>
              </div>
              <DialogFooter>
                <Button type='button' variant='outline' disabled={save.isPending} onClick={close}>
                  {tr('Cancel')}
                </Button>
                {maySave && (
                  <Button type='submit' form={formId} disabled={save.isPending || uploading} data-testid={`save-${queryKey}`}>
                    {save.isPending && <Loader2 className='me-2 h-4 w-4 animate-spin' />}
                    {tr('Save {noun}', { noun: trAny(noun) })}
                  </Button>
                )}
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={pendingSwitch !== null}
        onOpenChange={(next) => !next && setPendingSwitch(null)}
        title={tr('Discard unsaved changes?')}
        desc={tr('The {noun} you are editing has changes that are not saved.', { noun: trAny(noun) })}
        cancelBtnText={tr('Keep editing')}
        confirmText={tr('Discard changes')}
        destructive
        handleConfirm={() => {
          const target = pendingSwitch
          setPendingSwitch(null)
          if (target === 'close') setEditing(null)
          else if (target) openNow(target.item)
        }}
      />

      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(next) => !next && setDeleting(null)}
        title={tr('Delete this {noun}?', { noun: trAny(noun) })}
        desc={deleting ? tr('"{value}" will be removed from the website.', { value: itemTitle(deleting) }) : ''}
        confirmText={tr('Delete')}
        destructive
        isLoading={destroy.isPending}
        handleConfirm={() => deleting && destroy.mutate(deleting.id)}
      />
    </div>
  )
}

function ReorderButton<T extends Item>({
  config,
  queryKey,
  list,
  itemTitle,
  disabled,
  onSaved,
}: {
  config: ReorderConfig<T>
  queryKey: string
  list: () => Promise<T[]>
  itemTitle: (item: T) => string
  disabled: boolean
  onSaved: () => void
}) {
  const t = useT()
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button variant='outline' data-testid={`reorder-${queryKey}`} disabled={disabled} onClick={() => setOpen(true)}>
        <ArrowUpDown className='me-2 h-4 w-4' />
        {t('reorder.button')}
      </Button>
      <ReorderDialog
        open={open}
        onOpenChange={setOpen}
        title={config.title}
        queryKey={[queryKey]}
        load={list}
        save={config.save}
        renderLabel={(item) => itemTitle(item) || '—'}
        scopeOf={config.scopeOf}
        scopeLabel={config.scopeLabel}
        onSaved={onSaved}
      />
    </>
  )
}
