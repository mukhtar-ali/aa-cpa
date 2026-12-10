import { useState } from 'react'
import { snapshot, useUnsavedChanges } from '@/hooks/use-unsaved-changes'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Loader2, Pencil, Plus, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { useUploading } from '@/components/upload/upload-tracker'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { apiErrorMessage } from '@/lib/api-error'
import { publicationLabel, publicationStatus, statusVariant } from '@/lib/publication'
import { ErrorSummary } from './ErrorSummary'
import { FieldsForm } from './FieldsForm'
import { serverErrors, toFormValue, validateForm, type FieldDef, type FormErrors, type FormValue } from './model'

type Item = { id: string; isPublished?: boolean; publishedAt?: string | Date | null }

export interface ResourceManagerProps<T extends Item> {
  /** Singular name, e.g. `author`. */
  noun: string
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
}

/** The list of one content type with add, edit and delete. */
export function ResourceManager<T extends Item>({
  noun,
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
}: ResourceManagerProps<T>) {
  const queryClient = useQueryClient()
  const { data: items, isLoading, error } = useQuery({ queryKey: [queryKey], queryFn: list })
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

  const openNow = (item: T | null) => {
    setErrors({})
    const value = toFormValue(fields, (item ?? {}) as FormValue)
    setOpened(snapshot(value))
    setEditing({ id: item?.id ?? null, value })
  }
  const open = (item: T | null) => (dirty ? setPendingSwitch({ item }) : openNow(item))
  const close = () => (dirty ? setPendingSwitch('close') : setEditing(null))

  const save = useMutation({
    mutationFn: ({ id, payload }: { id: string | null; payload: FormValue }) =>
      id ? update(id, payload as never) : create(payload as never),
    onSuccess: () => {
      void refresh()
      setEditing(null)
      toast.success(`${label} saved`)
    },
    onError: (err: unknown) => {
      const found = serverErrors(err)
      const message = apiErrorMessage(err, `Could not save the ${noun}`)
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
      toast.success(`${label} deleted`)
    },
    onError: (err: unknown) => {
      setDeleting(null)
      toast.error(apiErrorMessage(err, `Could not delete the ${noun}`))
    },
  })

  const submit = (event: React.FormEvent) => {
    event.preventDefault()
    if (!editing) return
    const result = validateForm(fields, editing.value, schema)
    setErrors(result.errors)
    if (Object.keys(result.errors).length > 0) {
      toast.error('Not saved: some fields need attention.')
      return
    }
    save.mutate({ id: editing.id, payload: result.payload })
  }

  return (
    <div className='space-y-4' data-testid={`resource-${queryKey}`}>
      {editing ? (
        <Card>
          <CardHeader>
            <CardTitle>{editing.id ? `Edit ${noun}` : `New ${noun}`}</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={submit} noValidate className='space-y-4' data-testid={`form-${queryKey}`}>
              <FieldsForm fields={fields} value={editing.value} errors={errors} onChange={(value) => setEditing({ ...editing, value })} />
              <ErrorSummary fields={fields} errors={errors} />
              <div className='flex gap-2'>
                <Button type='submit' disabled={save.isPending || uploading} data-testid={`save-${queryKey}`}>
                  {save.isPending && <Loader2 className='me-2 h-4 w-4 animate-spin' />}
                  Save {noun}
                </Button>
                <Button type='button' variant='outline' disabled={save.isPending} onClick={close}>
                  Cancel
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      ) : (
        <Button data-testid={`add-${queryKey}`} onClick={() => open(null)}>
          <Plus className='me-1 h-4 w-4' /> Add {noun}
        </Button>
      )}

      {isLoading ? (
        <Skeleton className='h-32 w-full' />
      ) : error ? (
        <Alert variant='destructive'>
          <AlertDescription>{apiErrorMessage(error, 'Could not load the list. Please reload the page.')}</AlertDescription>
        </Alert>
      ) : !items?.length ? (
        <p className='rounded-md border border-dashed p-6 text-sm text-muted-foreground'>Nothing here yet.</p>
      ) : (
        <ul className='divide-y rounded-md border' data-testid={`list-${queryKey}`}>
          {items.map((item) => {
            const status = item.isPublished !== undefined ? publicationStatus(item) : null
            return (
              <li key={item.id} className='flex items-center justify-between gap-3 p-3'>
                <div className='min-w-0'>
                  <p className='truncate font-medium' dir='auto'>{itemTitle(item) || '(untitled)'}</p>
                  {itemDetail && <p className='truncate text-xs text-muted-foreground' dir='auto'>{itemDetail(item)}</p>}
                </div>
                <div className='flex shrink-0 items-center gap-2'>
                  {status && (
                    <Badge variant={statusVariant(status)}>{publicationLabel[status]}</Badge>
                  )}
                  {itemActions?.(item)}
                  <Button variant='outline' size='sm' aria-label={`Edit ${itemTitle(item)}`} onClick={() => open(item)}>
                    <Pencil className='h-4 w-4' />
                  </Button>
                  <Button variant='outline' size='sm' aria-label={`Delete ${itemTitle(item)}`} onClick={() => setDeleting(item)}>
                    <Trash2 className='h-4 w-4' />
                  </Button>
                </div>
              </li>
            )
          })}
        </ul>
      )}

      <ConfirmDialog
        open={pendingSwitch !== null}
        onOpenChange={(next) => !next && setPendingSwitch(null)}
        title='Discard unsaved changes?'
        desc={`The ${noun} you are editing has changes that are not saved.`}
        cancelBtnText='Keep editing'
        confirmText='Discard changes'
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
        title={`Delete this ${noun}?`}
        desc={deleting ? `"${itemTitle(deleting)}" will be removed from the website.` : ''}
        confirmText='Delete'
        destructive
        isLoading={destroy.isPending}
        handleConfirm={() => deleting && destroy.mutate(deleting.id)}
      />
    </div>
  )
}
