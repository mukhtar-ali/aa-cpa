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
    setError(valid ? '' : 'Enter the person’s email address')
    return valid
  }

  const exportData = useMutation({
    mutationFn: (value: string) => exportPdplData(value),
    onSuccess: (data, value) => {
      const count = data.leads.length + data.applications.length + data.consentRecords.length
      if (count === 0) return setResult(`No data is held for ${value}.`)
      downloadFile(`personal-data-${value}.json`, new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }))
      setResult(`Downloaded ${data.leads.length} lead(s), ${data.applications.length} application(s) and ${data.consentRecords.length} consent record(s).`)
    },
    onError: (err: unknown) => setError(apiErrorMessage(err, 'Could not export the data')),
  })
  const erase = useMutation({
    mutationFn: (value: string) => erasePdplData(value),
    onSuccess: (data) => {
      setConfirming(false)
      const items = data.erasureLog?.itemsErased ?? {}
      setResult(`Erased ${items.leadsCount ?? 0} lead(s), ${items.applicationsCount ?? 0} application(s) and ${items.consentRecordsCount ?? 0} consent record(s).`)
      void queryClient.invalidateQueries()
      toast.success('Data erased')
    },
    onError: (err: unknown) => {
      setConfirming(false)
      setError(apiErrorMessage(err, 'Could not erase the data'))
    },
  })

  if (!eraseLeads && !eraseApplications) return null

  return (
    <Card>
      <CardHeader>
        <CardTitle>Personal data requests (PDPL)</CardTitle>
      </CardHeader>
      <CardContent className='space-y-3'>
        <div className='flex flex-wrap gap-2'>
          <Input type='email' className='max-w-xs' aria-label='Email address of the person' placeholder='person@example.com' data-testid='pdpl-email-input' value={email} onChange={(e) => setEmail(e.target.value)} />
          <Button type='button' variant='secondary' data-testid='pdpl-export-btn' disabled={exportData.isPending} onClick={() => check() && exportData.mutate(email.trim())}>
            Export JSON
          </Button>
          {eraseLeads && eraseApplications && (
            <Button type='button' variant='destructive' data-testid='pdpl-erase-btn' disabled={erase.isPending} onClick={() => check() && setConfirming(true)}>
              Erase their data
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
          title='Erase this person’s data?'
          desc={`Every lead, job application, résumé and consent record for ${email.trim()} is deleted permanently.`}
          confirmText='Erase permanently'
          destructive
          isLoading={erase.isPending}
          handleConfirm={() => erase.mutate(email.trim())}
        />
      </CardContent>
    </Card>
  )
}
