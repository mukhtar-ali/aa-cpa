import { useState } from 'react'
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { RotateCw } from 'lucide-react'
import { toast } from 'sonner'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { apiErrorMessage } from '@/lib/api-error'
import { getAdminOutbox, retryAdminOutbox, type OutboxStatus } from '@/lib/leads-api'
import { ContentSection } from '../components/content-section'

const STATUSES: { value: OutboxStatus | ''; label: string }[] = [
  { value: 'failed', label: 'Failed' },
  { value: 'pending', label: 'Waiting to send' },
  { value: 'sending', label: 'Sending' },
  { value: 'sent', label: 'Sent' },
  { value: '', label: 'All' },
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
      toast.success('Queued to send again')
    },
    onError: (err: unknown) => toast.error(apiErrorMessage(err, 'Could not retry this email')),
  })
  const counts = outbox.data?.counts
  const items = outbox.data?.items ?? []

  return (
    <ContentSection title='Email delivery' desc='Emails the website sends (receipts, staff notifications, password resets) and the ones that failed.'>
      <div className='space-y-4' data-testid='email-delivery-feature'>
        <div className='flex flex-wrap gap-2' role='group' aria-label='Show emails by status'>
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
          <Alert variant='destructive'>
            <AlertDescription>{apiErrorMessage(outbox.error, 'Could not load the email list. Please reload the page.')}</AlertDescription>
          </Alert>
        ) : items.length === 0 ? (
          <p className='rounded-md border border-dashed p-6 text-sm text-muted-foreground'>
            {status === 'failed' ? 'No failed emails.' : 'No emails here.'}
          </p>
        ) : (
          <ul className='divide-y rounded-md border'>
            {items.map((item) => (
              <li key={item.id} className='flex flex-wrap items-start justify-between gap-3 p-3 text-sm [overflow-wrap:anywhere]'>
                <div className='min-w-0 space-y-1'>
                  <p className='font-medium' dir='auto'>
                    {item.type}
                  </p>
                  <p className='text-xs text-muted-foreground'>
                    To <bdi>{item.to || '—'}</bdi> · queued {new Date(item.createdAt).toLocaleString()} · {item.attempts}{' '}
                    attempt{item.attempts === 1 ? '' : 's'}
                    {item.sentAt ? ` · sent ${new Date(item.sentAt).toLocaleString()}` : ''}
                  </p>
                  {item.error && <p className='text-xs text-destructive'>{item.error}</p>}
                </div>
                <div className='flex items-center gap-2'>
                  <Badge variant={BADGE[item.status]}>{item.status}</Badge>
                  {(item.status === 'failed' || item.status === 'pending') && (
                    <Button variant='outline' size='sm' disabled={retry.isPending} onClick={() => retry.mutate(item.id)}>
                      <RotateCw className='me-1 h-4 w-4' /> Retry
                    </Button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
        <p className='text-xs text-muted-foreground'>Shows the latest 100. Failed emails usually mean the mail server settings in Email Settings are wrong or the server is down.</p>
      </div>
    </ContentSection>
  )
}
