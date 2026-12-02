import { useState } from 'react'
import { useDebouncedValue } from '@/hooks/use-debounced-value'
import { keepPreviousData, useMutation, useQuery } from '@tanstack/react-query'
import { Download } from 'lucide-react'
import { toast } from 'sonner'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { PageShell } from '@/components/layout/page-shell'
import { apiErrorMessage } from '@/lib/api-error'
import { downloadFile } from '@/lib/download'
import { exportAdminLeadsCsv, getAdminLeads } from '@/lib/leads-api'
import { getAdminServices } from '@/lib/services-api'
import { LEAD_STATUSES, LeadRow, SOURCE_LABELS } from './components/lead-row'
import { PrivacyCard } from './components/privacy-card'

const SOURCES = ['quote', 'contact', 'estimator', 'service_page']
const PAGE_SIZE = 20

export function Leads() {
  const [status, setStatus] = useState('')
  const [source, setSource] = useState('')
  const [search, setSearch] = useState('')
  const [serviceId, setServiceId] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [page, setPage] = useState(1)
  // Services for the filter (ADM-10). The list API caps a page at 100, more than this site will have.
  const services = useQuery({ queryKey: ['admin-services', 'lead-filter'], queryFn: () => getAdminServices({ page: 1, limit: 100 }), staleTime: 60_000 })
  // ADM-11: one request per keystroke hit the rate limit; the list follows the search box after a short pause.
  const debouncedSearch = useDebouncedValue(search.trim())
  const filters = {
    status: status || undefined,
    source: source || undefined,
    q: debouncedSearch || undefined,
    serviceId: serviceId || undefined,
    from: from || undefined,
    to: to || undefined,
  }
  const params = { ...filters, pageNumber: page, pageSize: PAGE_SIZE }
  const leads = useQuery({
    queryKey: ['admin-leads', params],
    queryFn: () => getAdminLeads(params as never),
    placeholderData: keepPreviousData,
  })
  const exportCsv = useMutation({
    mutationFn: () => exportAdminLeadsCsv(filters),
    onSuccess: (file) => downloadFile('inquiries.csv', file),
    onError: (err: unknown) => toast.error(apiErrorMessage(err, 'Could not export the inquiries')),
  })
  const items = leads.data?.items ?? []
  const pages = Math.max(1, leads.data?.totalPages ?? 1)
  const filter = (set: (value: string) => void) => (e: React.ChangeEvent<HTMLSelectElement | HTMLInputElement>) => {
    set(e.target.value)
    setPage(1)
  }
  const selectClass = 'rounded-md border bg-background px-3 py-2 text-sm'
  const serviceOptions = ((services.data as { items?: { id: string; title?: { en?: string; ar?: string }; slug?: string }[] } | undefined)?.items ?? []).map(
    (item) => ({ id: item.id, title: item.title?.en || item.title?.ar || item.slug || item.id }),
  )

  return (
    <PageShell title='Inquiries' description='Quote requests and contact messages sent from the website, with privacy (PDPL) tools.'>
      <div className='space-y-4' data-testid='leads-feature'>
        <div className='flex flex-wrap items-center gap-2'>
          <Input className='max-w-xs' aria-label='Search inquiries' placeholder='Search name, email, mobile…' value={search} onChange={filter(setSearch)} />
          <select aria-label='Filter by status' className={selectClass} value={status} onChange={filter(setStatus)}>
            <option value=''>All statuses</option>
            {LEAD_STATUSES.map((value) => (
              <option key={value}>{value}</option>
            ))}
          </select>
          <select aria-label='Filter by source' className={selectClass} value={source} onChange={filter(setSource)}>
            <option value=''>All sources</option>
            {SOURCES.map((value) => (
              <option key={value} value={value}>
                {SOURCE_LABELS[value]}
              </option>
            ))}
          </select>
          <select aria-label='Filter by service' className={`${selectClass} max-w-56`} value={serviceId} onChange={filter(setServiceId)}>
            <option value=''>All services</option>
            {serviceOptions.map((option) => (
              <option key={option.id} value={option.id}>
                {option.title}
              </option>
            ))}
          </select>
          <label className='flex items-center gap-1 text-sm'>
            From
            <Input type='date' className='w-auto' aria-label='Received from' value={from} max={to || undefined} onChange={filter(setFrom)} />
          </label>
          <label className='flex items-center gap-1 text-sm'>
            To
            <Input type='date' className='w-auto' aria-label='Received until' value={to} min={from || undefined} onChange={filter(setTo)} />
          </label>
          <Button variant='outline' className='ms-auto' data-testid='export-leads-csv' disabled={exportCsv.isPending} onClick={() => exportCsv.mutate()}>
            <Download className='me-1 h-4 w-4' /> Export CSV
          </Button>
        </div>

        {leads.isLoading ? (
          <Skeleton className='h-48 w-full' />
        ) : leads.error ? (
          <Alert variant='destructive'>
            <AlertDescription>{apiErrorMessage(leads.error, 'Could not load the inquiries. Please reload the page.')}</AlertDescription>
          </Alert>
        ) : items.length === 0 ? (
          <p className='rounded-md border border-dashed p-6 text-sm text-muted-foreground'>No inquiries found.</p>
        ) : (
          <Card className='py-0'>
            <ul className='divide-y'>
              {items.map((lead) => (
                <LeadRow key={lead.id} lead={lead} />
              ))}
            </ul>
          </Card>
        )}
        {pages > 1 && (
          <div className='flex items-center justify-center gap-3 text-sm'>
            <Button variant='outline' size='sm' disabled={page <= 1} onClick={() => setPage(page - 1)}>
              Previous
            </Button>
            Page {page} of {pages}
            <Button variant='outline' size='sm' disabled={page >= pages} onClick={() => setPage(page + 1)}>
              Next
            </Button>
          </div>
        )}
        <PrivacyCard />
      </div>
    </PageShell>
  )
}
