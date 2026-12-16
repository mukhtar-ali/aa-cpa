import { formatDateTime } from '@/i18n/format'
import { getLanguage } from '@/i18n/current'
import { tr, trAny } from '@/i18n/tr'
import { useAreaAccess } from '@/hooks/use-area-access'
import { useState } from 'react'
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { RotateCw } from 'lucide-react'
import { toast } from 'sonner'
import { EmptyState } from '@/components/empty-state'
import { LoadError } from '@/components/load-error'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { apiErrorMessage } from '@/lib/api-error'
import { getAdminOutbox, retryAdminOutbox, type OutboxStatus } from '@/lib/leads-api'
import { ContentSection } from '../components/content-section'

/** The API sends a fixed category, then the mail server's code in brackets: only the category is translated. */
const translateError = (error: string) => error.replace(/^[^(]+?(?= \(|$)/, (category) => trAny(category))

const STATUSES: { value: OutboxStatus | ''; label: string }[] = [
  { value: 'failed', label: tr('Failed') },
  { value: 'pending', label: tr('Waiting to send') },
  { value: 'sending', label: tr('Sending') },
  { value: 'sent', label: tr('Sent') },
  { value: '', label: tr('All') },
]

const BADGE: Record<OutboxStatus, 'default' | 'secondary' | 'destructive' | 'outline'> = {
  failed: 'destructive',
  pending: 'secondary',
  sending: 'outline',
  sent: 'default',
}

/**
 * Email delivery (ADM-20): emails the system could not send, with the reason and a Retry. Only the email's type, a
 * masked address for members of the public and the kind of error are shown: subjects, contents and raw server errors
 * name applicants and enquirers.
 */
export function EmailDeliveryFeature() {
  const canRetry = useAreaAccess('email_delivery').update
  const queryClient = useQueryClient()
  const [status, setStatus] = useState<OutboxStatus | ''>('failed')
  const outbox = useQuery({
    queryKey: ['admin-outbox', status],
    queryFn: () => getAdminOutbox(status || undefined),
    placeholderData: keepPreviousData,
    refetchInterval: 30_000,
  })
  const retry = useMutation({
    mutationFn: (id: string) => retryAdminOutbox(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin-outbox'] })
      toast.success(tr('Queued to send again'))
    },
    onError: (err: unknown) => toast.error(apiErrorMessage(err, tr('Could not retry this email'))),
  })
  const counts = outbox.data?.counts
  const items = outbox.data?.items ?? []

  return (
    <ContentSection title={tr('Email delivery')} desc={tr('Emails the website sends (receipts, staff notifications, password resets) and the ones that failed.')}>
      <div className='flex flex-col gap-4' data-testid='email-delivery-feature'>
        <div className='flex flex-wrap gap-2' role='group' aria-label={tr('Show emails by status')}>
          {STATUSES.map((option) => (
            <Button
              key={option.label}
              variant={status === option.value ? 'default' : 'outline'}
              size='sm'
              aria-pressed={status === option.value}
              onClick={() => setStatus(option.value)}
            >
              {option.label}
              {option.value && counts ? ` (${counts[option.value]})` : ''}
            </Button>
          ))}
        </div>

        {outbox.isLoading ? (
          <Skeleton className='h-40 w-full' />
        ) : outbox.error ? (
          <LoadError error={outbox.error} onRetry={() => void outbox.refetch()} />
        ) : items.length === 0 ? (
          <EmptyState title={status === 'failed' ? tr('No failed emails.') : tr('No emails here.')} />
        ) : (
          <ul className='divide-y rounded-md border'>
            {items.map((item) => (
              <li key={item.id} className='flex flex-wrap items-start justify-between gap-3 p-3 text-sm [overflow-wrap:anywhere]'>
                <div className='min-w-0 flex flex-col gap-1'>
                  <p className='font-medium' dir='auto'>
                    {trAny(item.type)}
                  </p>
                  <p className='text-xs text-muted-foreground'>
                    {tr('To')}{' '}<bdi>{item.to || '—'}</bdi>{' '}{tr('· queued')}{' '}{formatDateTime(item.createdAt, getLanguage())} · {item.attempts === 1 ? tr('1 attempt') : tr('{count} attempts', { count: item.attempts })}
                    {item.sentAt ? tr(' · sent {value}', { value: formatDateTime(item.sentAt, getLanguage()) }) : ''}
                  </p>
                  {item.error && <p className='text-xs text-destructive'>{translateError(item.error)}</p>}
                </div>
                <div className='flex items-center gap-2'>
                  <Badge variant={BADGE[item.status]}>{trAny(item.status)}</Badge>
                  {canRetry && (item.status === 'failed' || item.status === 'pending') && (
                      <Button variant='outline' size='sm' disabled={retry.isPending} onClick={() => retry.mutate(item.id)}>
                        <RotateCw className='size-4' />{' '}{tr('Retry')}
                      </Button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
        <p className='text-xs text-muted-foreground'>{tr('Shows the latest 100. Failed emails usually mean the mail server settings in Email settings are wrong or the server is down.')}</p>
      </div>
    </ContentSection>
  )
}
