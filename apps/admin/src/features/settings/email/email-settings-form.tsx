import { tr } from '@/i18n/tr'
import { useAreaAccess } from '@/hooks/use-area-access'
import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { useUnsavedChanges } from '@/hooks/use-unsaved-changes'
import { formResolver } from '@/lib/form-resolver'
import { Loader2, Send } from 'lucide-react'
import { getDefaultEmailSettings, EmailSettingsSchema, type EmailSettingsModel } from '@repo/shared'
import { Button } from '@/components/ui/button'
import { LoadError } from '@/components/load-error'
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import { Skeleton } from '@/components/ui/skeleton'
import { useEmailSettings, useSendTestEmail, useUpdateEmailSettings } from '../hooks/use-email-settings'

export function EmailSettingsForm() {
  const canSave = useAreaAccess('system_settings').update
  const { data, isLoading, isError, error, refetch } = useEmailSettings()
  const updateEmailSettings = useUpdateEmailSettings()
  const sendTestEmail = useSendTestEmail()
  const [testEmailTo, setTestEmailTo] = useState('')

  const form = useForm<EmailSettingsModel>({
    resolver: formResolver(EmailSettingsSchema),
    defaultValues: getDefaultEmailSettings(),
  })

  // ADM-14: leaving the page or reloading with unsaved changes asks first.
  useUnsavedChanges(form.formState.isDirty)

  useEffect(() => {
    if (data) form.reset(data)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data])

  const onSubmit = async (values: EmailSettingsModel) => {
    await updateEmailSettings.mutateAsync(values)
  }

  if (isError) {
    return <LoadError error={error} onRetry={() => void refetch()} />
  }

  if (isLoading) {
    return (
      <div className='flex flex-col gap-4'>
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className='h-10 w-full' />
        ))}
      </div>
    )
  }

  return (
    <div className='flex flex-col gap-8'>
      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className='flex flex-col gap-6'>
          <div className='grid grid-cols-1 gap-4 sm:grid-cols-2'>
            <FormField
              control={form.control}
              name='smtpHost'
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{tr('SMTP host')}</FormLabel>
                  <FormControl>
                    <Input placeholder={tr('smtp.example.com')} {...field} value={field.value ?? ''} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name='smtpPort'
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{tr('SMTP port')}</FormLabel>
                  <FormControl>
                    <Input type='number' placeholder='587' {...field} value={field.value ?? ''} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name='smtpUser'
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{tr('SMTP username')}</FormLabel>
                  <FormControl>
                    <Input {...field} value={field.value ?? ''} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name='smtpPass'
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{tr('SMTP password')}</FormLabel>
                  <FormControl>
                    <Input type='password' {...field} value={field.value ?? ''} />
                  </FormControl>
                  <FormDescription>{tr('Left as-is unless you type a new value.')}</FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name='smtpFromEmail'
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{tr('From email')}</FormLabel>
                  <FormControl>
                    <Input type='email' placeholder={tr('no-reply@example.com')} {...field} value={field.value ?? ''} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name='smtpFromName'
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{tr('From name')}</FormLabel>
                  <FormControl>
                    <Input {...field} value={field.value ?? ''} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>

          <FormField
            control={form.control}
            name='smtpSecure'
            render={({ field }) => (
              <FormItem className='flex flex-row items-center gap-2'>
                <FormLabel className='mb-0'>{tr('Use TLS/SSL')}</FormLabel>
                <FormControl>
                  <Switch checked={field.value} onCheckedChange={field.onChange} />
                </FormControl>
              </FormItem>
            )}
          />

          {canSave && (
            <Button className='self-start' type='submit' disabled={updateEmailSettings.isPending}>
              {updateEmailSettings.isPending && <Loader2 className='size-4 animate-spin' />}
              {updateEmailSettings.isPending ? tr('Saving...') : tr('Save changes')}
            </Button>
          )}
        </form>
      </Form>

      {canSave && (
        <div className='flex flex-col gap-2 rounded-md border p-4'>
          <p className='text-sm font-medium'>{tr('Send a test email')}</p>
          <p className='text-sm text-muted-foreground'>
            {tr('Sends using the settings currently saved above (save first if you just changed them).')}
          </p>
          <div className='flex items-center gap-2'>
            <Input
              type='email'
              placeholder={tr('you@example.com')}
              value={testEmailTo}
              onChange={(e) => setTestEmailTo(e.target.value)}
              className='max-w-xs'
            />
            <Button
              type='button'
              variant='outline'
              disabled={!testEmailTo || sendTestEmail.isPending}
              onClick={() => sendTestEmail.mutate(testEmailTo)}
            >
              {sendTestEmail.isPending ? <Loader2 className='size-4 animate-spin' /> : <Send className='size-4' />}
              {tr('Send test')}
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}
