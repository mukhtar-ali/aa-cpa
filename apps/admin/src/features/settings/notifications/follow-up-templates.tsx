import { tr } from '@/i18n/tr'
import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { FollowUpTemplatesSchema, PermissionEnum, type FollowUpTemplatesModel } from '@repo/shared'
import { useHasPermission } from '@/hooks/use-has-permission'
import { useUnsavedChanges } from '@/hooks/use-unsaved-changes'
import { LoadError } from '@/components/load-error'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { Textarea } from '@/components/ui/textarea'
import { apiErrorMessage } from '@/lib/api-error'
import { getFollowUpTemplates, saveFollowUpTemplates } from '@/lib/system-api'

const FIELDS: { name: keyof FollowUpTemplatesModel; label: string; dir: 'rtl' | 'ltr'; long?: boolean }[] = [
  { name: 'whatsappAr', label: tr('WhatsApp message (Arabic)'), dir: 'rtl', long: true },
  { name: 'whatsappEn', label: tr('WhatsApp message (English)'), dir: 'ltr', long: true },
  { name: 'emailSubjectAr', label: tr('Email subject (Arabic)'), dir: 'rtl' },
  { name: 'emailSubjectEn', label: tr('Email subject (English)'), dir: 'ltr' },
  { name: 'emailBodyAr', label: tr('Email message (Arabic)'), dir: 'rtl', long: true },
  { name: 'emailBodyEn', label: tr('Email message (English)'), dir: 'ltr', long: true },
]

/** The greetings the WhatsApp and Email buttons on an inquiry start with (feature 005, FR-026). */
export function FollowUpTemplatesForm() {
  const queryClient = useQueryClient()
  const canSave = useHasPermission(PermissionEnum.AdminPortalNotificationSettingsUpdate)
  const stored = useQuery({ queryKey: ['follow-up-templates'], queryFn: getFollowUpTemplates })
  // Only what has been typed: untouched fields follow what is stored.
  const [edits, setEdits] = useState<Partial<FollowUpTemplatesModel>>({})
  const [invalid, setInvalid] = useState<string[]>([])
  const value = stored.data ? { ...stored.data, ...edits } : undefined
  const dirty = Boolean(stored.data) && FIELDS.some(({ name }) => edits[name] !== undefined && edits[name] !== stored.data![name])
  useUnsavedChanges(dirty)

  const save = useMutation({
    mutationFn: saveFollowUpTemplates,
    onSuccess: (_, saved) => {
      queryClient.setQueryData(['follow-up-templates'], saved)
      setEdits({})
      toast.success(tr('Follow-up messages saved'))
    },
    onError: (err: unknown) => toast.error(apiErrorMessage(err, tr('Could not save the follow-up messages'))),
  })

  return (
    <section className='mt-10 flex flex-col gap-4' aria-labelledby='follow-up-heading' data-testid='follow-up-templates'>
      <div>
        <h4 id='follow-up-heading' className='font-medium'>
          {tr('Follow-up messages')}
        </h4>
        <p className='text-sm text-muted-foreground'>
          {tr('What the WhatsApp and Email buttons on an inquiry start with.')}{' '}<bdi dir='ltr'>{tr('{name}')}</bdi>{' '}{tr('becomes the person\'s name and')}{' '}
          <bdi dir='ltr'>{tr('{service}')}</bdi>{' '}{tr('the service they asked about. You can change the text before sending.')}
        </p>
      </div>
      {stored.error ? (
        <LoadError error={stored.error} onRetry={() => void stored.refetch()} />
      ) : !value ? (
        <Skeleton className='h-64 w-full' />
      ) : (
        <form
          className='flex flex-col gap-4'
          onSubmit={(e) => {
            e.preventDefault()
            const parsed = FollowUpTemplatesSchema.safeParse(value)
            setInvalid(parsed.success ? [] : parsed.error.issues.map((issue) => String(issue.path[0])))
            if (parsed.success) save.mutate(parsed.data)
          }}
          noValidate
        >
          {FIELDS.map(({ name, label, dir, long }) => {
            const Control = long ? Textarea : Input
            const error = invalid.includes(name)
            return (
              <div key={name} className='flex flex-col gap-1'>
                <Label htmlFor={`follow-up-${name}`}>{label}</Label>
                <Control
                  id={`follow-up-${name}`}
                  dir={dir}
                  disabled={!canSave}
                  value={value[name]}
                  aria-invalid={error}
                  aria-describedby={error ? `follow-up-${name}-error` : undefined}
                  onChange={(e) => setEdits({ ...edits, [name]: e.target.value })}
                />
                {error && (
                  <p id={`follow-up-${name}-error`} className='text-sm text-destructive'>
                    {tr('Write this message, within the length limit.')}
                  </p>
                )}
              </div>
            )
          })}
          {canSave && (
            <Button className='self-start' type='submit' disabled={!dirty || save.isPending}>
              {tr('Save follow-up messages')}
            </Button>
          )}
        </form>
      )}
    </section>
  )
}
