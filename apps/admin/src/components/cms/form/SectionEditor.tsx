import { tr } from '@/i18n/tr'
import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { snapshot, useUnsavedChanges } from '@/hooks/use-unsaved-changes'
import { Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { isPreviewableSection, isRevisionedSection } from '@repo/shared'
import { useUploading } from '@/components/upload/upload-tracker'
import { RevisionHistory } from '@/components/cms/RevisionHistory'
import { LoadError } from '@/components/load-error'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { apiErrorMessage } from '@/lib/api-error'
import { sectionEditPermission, sectionPublishPermission } from '@/lib/page-permissions'
import { PublishNote } from '@/components/publish-note'
import { useHasPermission } from '@/hooks/use-has-permission'
import { useAuthStore } from '@/stores/auth-store'
import { useT } from '@/i18n/use-t'
import { createPreviewDraft } from '@/lib/preview-api'
import { getAdminSection, updateAdminSection } from '@/lib/sections-api'
import { ErrorSummary } from './ErrorSummary'
import { FieldsForm } from './FieldsForm'
import { SectionPreviewControls, type PreviewLanguage } from './SectionPreviewControls'
import { serverErrors, toFormValue, validateForm, type FieldDef, type FormErrors, type FormValue } from './model'

interface Props {
  /** Section type in the API's registry, e.g. `page-home`. */
  type: string
  fields: FieldDef[] | ((value: FormValue) => FieldDef[])
  schema: Parameters<typeof validateForm>[2]
  /** Starting content when the section was never saved. */
  initial?: FormValue
  /** Adjusts what was stored before the form shows it (for example older key names). */
  prepare?: (data: FormValue) => FormValue
  description?: string
}

const isMissing = (err: unknown) => (err as { response?: { status?: number } } | null)?.response?.status === 404

/** Loads and saves one block of page content (`/api/admin/sections/:type`). */
export function SectionEditor({ type, fields, schema, initial = {}, prepare, description }: Props) {
  const { data, isFetchedAfterMount, error, refetch } = useQuery({
    queryKey: ['admin-section', type],
    queryFn: () =>
      getAdminSection<FormValue>(type).catch((err) => {
        if (isMissing(err)) return initial
        throw err
      }),
    // The form starts from what is stored now, not from a cached copy; later refetches must not replace what is being typed.
    refetchOnMount: 'always',
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  })

  if (!isFetchedAfterMount) return <Skeleton className='h-64 w-full' />
  if (error || !data) {
    return <LoadError error={error} onRetry={() => void refetch()} />
  }
  return <SectionForm key={type} type={type} fields={fields} schema={schema} data={prepare ? prepare(data) : data} description={description} />
}

export function SectionForm({
  type,
  fields,
  schema,
  data,
  description,
}: Omit<Props, 'initial' | 'prepare'> & { data: FormValue }) {
  const resolve = (value: FormValue) => (typeof fields === 'function' ? fields(value) : fields)
  const [value, setValue] = useState<FormValue>(() => toFormValue(resolve(data), data))
  // What was loaded or last saved: the form is "unsaved" while it differs (ADM-14).
  const [saved, setSaved] = useState(() => snapshot(value))
  useUnsavedChanges(snapshot(value) !== saved)
  const [errors, setErrors] = useState<FormErrors>({})
  const current = resolve(value)
  const queryClient = useQueryClient()
  const uploading = useUploading()
  const t = useT()
  const canEdit = useHasPermission(sectionEditPermission(type))
  const publish = sectionPublishPermission(type)
  const held = useAuthStore((state) => state.auth.user?.permissions)
  // Editing without Publish still allows a preview, which changes nothing visitors see.
  const canSave = canEdit && (!publish || Boolean(held?.includes(publish)))
  const save = useMutation({
    mutationFn: (payload: FormValue) => updateAdminSection(type, payload),
    onSuccess: (_, payload) => {
      setSaved(snapshot(value))
      queryClient.setQueryData(['admin-section', type], payload)
      void queryClient.invalidateQueries({ queryKey: ['revisions', type] })
      toast.success(tr('Saved. The public site updates within a minute.'))
    },
    onError: (err: unknown) => {
      setErrors(serverErrors(err))
      toast.error(apiErrorMessage(err, tr('Could not save')))
    },
  })

  /** A restored version is saved already: the form shows it as it is. */
  const restored = (content: unknown) => {
    const next = toFormValue(resolve(content as FormValue), content as FormValue)
    setValue(next)
    setSaved(snapshot(next))
    setErrors({})
    queryClient.setQueryData(['admin-section', type], content)
  }

  const submit = (event: React.FormEvent) => {
    event.preventDefault()
    if (!canSave) return
    const result = validateForm(current, value, schema)
    setErrors(result.errors)
    if (Object.keys(result.errors).length > 0) {
      toast.error(tr('Not saved: some fields need attention.'))
      return
    }
    save.mutate(result.payload)
  }

  // Same checks as Save, so a preview never shows something that could not be saved.
  const preview = async (lang: PreviewLanguage) => {
    const result = validateForm(current, value, schema)
    setErrors(result.errors)
    if (Object.keys(result.errors).length > 0) {
      toast.error(t('preview.invalid'))
      return
    }
    // Opened during the click so the browser does not block it while the address is fetched.
    const tab = window.open('', '_blank')
    try {
      const { url } = await createPreviewDraft({ sectionType: type, data: result.payload, lang })
      if (tab) {
        tab.opener = null
        tab.location.href = url
      } else {
        window.location.assign(url)
      }
    } catch (err) {
      tab?.close()
      setErrors(serverErrors(err))
      toast.error(apiErrorMessage(err, t('preview.failed')))
    }
  }

  return (
    <form onSubmit={submit} noValidate className='flex flex-col gap-4' data-testid={`section-form-${type}`}>
      {description && <p className='text-sm text-muted-foreground'>{description}</p>}
      <FieldsForm fields={current} value={value} onChange={setValue} errors={errors} />
      <ErrorSummary fields={current} errors={errors} />
      {/* A viewer may read the pages (and the legal ones) but not save them. */}
      {canEdit && !canSave && <PublishNote />}
      {canSave && (
        <Button className='self-start' type='submit' disabled={save.isPending || uploading} data-testid={`section-save-${type}`}>
          {save.isPending && <Loader2 className='size-4 animate-spin' />}
          {tr('Save')}
        </Button>
      )}
      {canEdit && isPreviewableSection(type) && <SectionPreviewControls onPreview={preview} disabled={uploading} />}
      {canEdit && isRevisionedSection(type) && (
        <RevisionHistory type={type} canRestore={canSave} unsaved={snapshot(value) !== saved} onRestored={restored} />
      )}
    </form>
  )
}
