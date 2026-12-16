import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { MaintenanceSettingsModel, SystemSettingsViewModel } from '@repo/shared'
import { RefreshCw } from 'lucide-react'
import { toast } from 'sonner'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { LoadError } from '@/components/load-error'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Separator } from '@/components/ui/separator'
import { Skeleton } from '@/components/ui/skeleton'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import { formatDateTime } from '@/i18n/format'
import { useLanguage } from '@/i18n/language-context'
import { useT } from '@/i18n/use-t'
import { apiErrorMessage } from '@/lib/api-error'
import { getSystemSettings, refreshSite, saveMaintenance } from '@/lib/system-api'
import { ContentSection } from '../components/content-section'

type Maintenance = SystemSettingsViewModel['maintenance']

/** An ISO time as the value of a `datetime-local` input, which holds the reader's local time. */
function toLocalInput(iso: string): string {
  const date = new Date(iso)
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16)
}

function MaintenanceForm({ current }: { current: Maintenance }) {
  const t = useT()
  const language = useLanguage()
  const queryClient = useQueryClient()
  const [enabled, setEnabled] = useState(current.enabled)
  const [messageAr, setMessageAr] = useState(current.messageAr)
  const [messageEn, setMessageEn] = useState(current.messageEn)
  // A time that has already passed is not offered again: saving clears it.
  const [endsAt, setEndsAt] = useState(current.endsAt && !current.ended ? toLocalInput(current.endsAt) : '')
  const [confirming, setConfirming] = useState<MaintenanceSettingsModel | null>(null)
  const [endError, setEndError] = useState(false)

  const save = useMutation({
    mutationFn: saveMaintenance,
    onSuccess: (_, sent) => toast.success(t(sent.enabled ? 'system.turnedOn' : current.enabled ? 'system.turnedOff' : 'system.saved')),
    onError: (err) => toast.error(apiErrorMessage(err, t('system.saveFailed'))),
    onSettled: () => {
      setConfirming(null)
      return queryClient.invalidateQueries({ queryKey: ['system-settings'] })
    },
  })

  const submit = (event: React.FormEvent) => {
    event.preventDefault()
    const end = enabled && endsAt ? new Date(endsAt) : null
    const past = Boolean(end && end.getTime() <= Date.now())
    setEndError(past)
    if (past) return
    const next = { enabled, messageAr: messageAr.trim(), messageEn: messageEn.trim(), endsAt: end ? end.toISOString() : null }
    // Closing the website is asked about; changing the message of a closed site, or opening it, is not.
    if (enabled && !current.enabled) setConfirming(next)
    else save.mutate(next)
  }

  return (
    <form className='flex flex-col gap-4' onSubmit={submit} noValidate>
      <div className='flex flex-wrap items-center gap-3'>
        <h4 className='font-medium'>{t('system.maintenance')}</h4>
        <Badge variant={current.enabled ? 'destructive' : 'secondary'}>{t(current.enabled ? 'system.on' : 'system.off')}</Badge>
      </div>
      <p className='text-sm text-muted-foreground'>{t('system.maintenanceHelp')}</p>
      {current.ended && current.endsAt && (
        <p className='text-sm' role='status'>
          {t('system.endedAt', { time: formatDateTime(current.endsAt, language) })}
        </p>
      )}
      <div className='flex items-center gap-2'>
        <Switch id='maintenance-enabled' checked={enabled} onCheckedChange={setEnabled} />
        <Label htmlFor='maintenance-enabled'>{t('system.switch')}</Label>
      </div>
      <div className='flex flex-col gap-2'>
        <Label htmlFor='maintenance-message-ar'>{t('system.messageAr')}</Label>
        <Textarea id='maintenance-message-ar' dir='rtl' lang='ar' maxLength={500} value={messageAr} onChange={(e) => setMessageAr(e.target.value)} />
      </div>
      <div className='flex flex-col gap-2'>
        <Label htmlFor='maintenance-message-en'>{t('system.messageEn')}</Label>
        <Textarea id='maintenance-message-en' dir='ltr' lang='en' maxLength={500} value={messageEn} onChange={(e) => setMessageEn(e.target.value)} />
        <p className='text-xs text-muted-foreground'>{t('system.messageHelp')}</p>
      </div>
      <div className='flex flex-col gap-2'>
        <Label htmlFor='maintenance-ends'>{t('system.endsAt')}</Label>
        <Input
          id='maintenance-ends'
          type='datetime-local'
          className='w-fit'
          disabled={!enabled}
          value={endsAt}
          aria-invalid={endError}
          aria-describedby='maintenance-ends-help'
          onChange={(e) => {
            setEndsAt(e.target.value)
            setEndError(false)
          }}
        />
        <p id='maintenance-ends-help' className={endError ? 'text-xs text-destructive' : 'text-xs text-muted-foreground'}>
          {t(endError ? 'system.endInPast' : 'system.endsAtHelp')}
        </p>
      </div>
      <Button className='self-start' type='submit' disabled={save.isPending}>
        {t(save.isPending ? 'system.saving' : 'system.save')}
      </Button>
      <ConfirmDialog
        open={Boolean(confirming)}
        onOpenChange={(open) => !open && setConfirming(null)}
        title={t('system.confirmTitle')}
        desc={t('system.confirmBody')}
        confirmText={t('system.confirm')}
        cancelBtnText={t('common.cancel')}
        destructive
        isLoading={save.isPending}
        handleConfirm={() => confirming && save.mutate(confirming)}
      />
    </form>
  )
}

function RefreshSite() {
  const t = useT()
  const refresh = useMutation({
    mutationFn: refreshSite,
    onSuccess: (result) =>
      result.ok ? toast.success(t('system.refreshed')) : toast.error(t('system.refreshFailed'), { description: result.error }),
    onError: (err) => toast.error(apiErrorMessage(err, t('system.refreshFailed'))),
  })
  return (
    <div className='flex flex-col gap-3'>
      <h4 className='font-medium'>{t('system.refresh')}</h4>
      <p className='text-sm text-muted-foreground'>{t('system.refreshHelp')}</p>
      <Button className='self-start' variant='outline' disabled={refresh.isPending} onClick={() => refresh.mutate()}>
        <RefreshCw className={refresh.isPending ? 'size-4 animate-spin' : 'size-4'} />
        {t(refresh.isPending ? 'system.refreshing' : 'system.refresh')}
      </Button>
    </div>
  )
}

/** Maintenance mode and "Refresh public site" (feature 005, Story 4). */
export function SystemSettingsFeature() {
  const t = useT()
  const settings = useQuery({ queryKey: ['system-settings'], queryFn: getSystemSettings })

  return (
    <ContentSection title={t('system.title')} desc={t('system.description')}>
      <div className='flex flex-col gap-6'>
        <RefreshSite />
        <Separator />
        {settings.isLoading ? (
          <Skeleton className='h-60 w-full' />
        ) : settings.error || !settings.data ? (
          <LoadError error={settings.error} onRetry={() => void settings.refetch()} />
        ) : (
          // Remounted after each save, so the fields show what is stored.
          <MaintenanceForm key={settings.data.maintenance.changedAt ?? 'new'} current={settings.data.maintenance} />
        )}
      </div>
    </ContentSection>
  )
}
