import { tr } from '@/i18n/tr'
import { useAreaAccess } from '@/hooks/use-area-access'
import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { apiErrorMessage } from '@/lib/api-error'
import { downloadFile } from '@/lib/download'
import { erasePdplData, exportPdplData } from '@/lib/leads-api'

const isEmail = (value: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)

/** A person's rights under the PDPL: hand over, or erase, everything held about one email address. */
export function PrivacyCard() {
  // Export takes either Erase tick; erasing takes both (the same rules as the API).
  const eraseLeads = useAreaAccess('leads').erase
  const eraseApplications = useAreaAccess('applications').erase
  const queryClient = useQueryClient()
  const [email, setEmail] = useState('')
  const [error, setError] = useState('')
  const [result, setResult] = useState('')
  const [confirming, setConfirming] = useState(false)

  const check = () => {
    setResult('')
    const valid = isEmail(email.trim())
    setError(valid ? '' : tr('Enter the person’s email address'))
    return valid
  }

  const exportData = useMutation({
    mutationFn: (value: string) => exportPdplData(value),
    onSuccess: (data, value) => {
      const count = data.leads.length + data.applications.length + data.consentRecords.length
      if (count === 0) return setResult(tr('No data is held for {value}.', { value }))
      downloadFile(`personal-data-${value}.json`, new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }))
      setResult(tr('Downloaded {count} lead(s), {count2} application(s) and {count3} consent record(s).', { count: data.leads.length, count2: data.applications.length, count3: data.consentRecords.length }))
    },
    onError: (err: unknown) => setError(apiErrorMessage(err, tr('Could not export the data'))),
  })
  const erase = useMutation({
    mutationFn: (value: string) => erasePdplData(value),
    onSuccess: (data) => {
      setConfirming(false)
      const items = data.erasureLog?.itemsErased ?? {}
      setResult(tr('Erased {value} lead(s), {value2} application(s) and {value3} consent record(s).', { value: items.leadsCount ?? 0, value2: items.applicationsCount ?? 0, value3: items.consentRecordsCount ?? 0 }))
      void queryClient.invalidateQueries()
      toast.success(tr('Data erased'))
    },
    onError: (err: unknown) => {
      setConfirming(false)
      setError(apiErrorMessage(err, tr('Could not erase the data')))
    },
  })

  if (!eraseLeads && !eraseApplications) return null

  return (
    <Card>
      <CardHeader>
        <CardTitle>{tr('Personal data requests (PDPL)')}</CardTitle>
      </CardHeader>
      <CardContent className='flex flex-col gap-3'>
        <div className='flex flex-wrap gap-2'>
          <Input type='email' className='max-w-xs' aria-label={tr('Email address of the person')} placeholder={tr('person@example.com')} data-testid='pdpl-email-input' value={email} onChange={(e) => setEmail(e.target.value)} />
          <Button type='button' variant='secondary' data-testid='pdpl-export-btn' disabled={exportData.isPending} onClick={() => check() && exportData.mutate(email.trim())}>
            {tr('Export JSON')}
          </Button>
          {eraseLeads && eraseApplications && (
            <Button type='button' variant='destructive' data-testid='pdpl-erase-btn' disabled={erase.isPending} onClick={() => check() && setConfirming(true)}>
              {tr('Erase their data')}
            </Button>
          )}
        </div>
        {error && (
          <p className='text-sm text-destructive' role='alert'>
            {error}
          </p>
        )}
        {result && (
          <p className='text-sm' role='status'>
            {result}
          </p>
        )}
        <ConfirmDialog
          open={confirming}
          onOpenChange={setConfirming}
          title={tr('Erase this person’s data?')}
          desc={tr('Every lead, job application, résumé and consent record for {value} is deleted permanently.', { value: email.trim() })}
          confirmText={tr('Erase permanently')}
          destructive
          isLoading={erase.isPending}
          handleConfirm={() => erase.mutate(email.trim())}
        />
      </CardContent>
    </Card>
  )
}
