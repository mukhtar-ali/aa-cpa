import { useAreaAccess } from '@/hooks/use-area-access'
import { useState } from 'react'
import { useDebouncedValue } from '@/hooks/use-debounced-value'
import { keepPreviousData, useMutation, useQuery } from '@tanstack/react-query'
import { Download } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { ServerSidePagination } from '@/components/data-table/server-side-pagination'
import { EmptyState } from '@/components/empty-state'
import { PageShell } from '@/components/layout/page-shell'
import { LoadError } from '@/components/load-error'
import { apiErrorMessage } from '@/lib/api-error'
import { downloadFile } from '@/lib/download'
import { exportAdminLeadsCsv, getAdminLeads } from '@/lib/leads-api'
import { getAdminServices } from '@/lib/services-api'
import { LEAD_STATUSES, LeadRow, SOURCE_LABELS } from './components/lead-row'
import { PrivacyCard } from './components/privacy-card'

const SOURCES = ['quote', 'contact', 'estimator', 'service_page']
const ALL_VALUE = '__all__'

export function Leads() {
  const canExport = useAreaAccess('leads').export
  const [status, setStatus] = useState('')
  const [source, setSource] = useState('')
  const [search, setSearch] = useState('')
  const [serviceId, setServiceId] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(20)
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
  const params = { ...filters, pageNumber: page, pageSize }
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
  const total = leads.data?.totalCount ?? leads.data?.total ?? leads.data?.meta?.total ?? items.length
  const pages = Math.max(1, leads.data?.totalPages ?? leads.data?.meta?.totalPages ?? 1)
  const filter = (set: (value: string) => void) => (e: React.ChangeEvent<HTMLInputElement>) => {
    set(e.target.value)
    setPage(1)
  }
  const selectFilter = (set: (value: string) => void) => (next: string) => {
    set(next === ALL_VALUE ? '' : next)
    setPage(1)
  }
  const serviceOptions = ((services.data as { items?: { id: string; title?: { en?: string; ar?: string }; slug?: string }[] } | undefined)?.items ?? []).map(
    (item) => ({ id: item.id, title: item.title?.en || item.title?.ar || item.slug || item.id }),
  )

  return (
    <PageShell title='Inquiries' description='Quote requests and contact messages sent from the website, with privacy (PDPL) tools.'>
      <div className='space-y-4' data-testid='leads-feature'>
        <div className='flex flex-wrap items-center gap-2'>
          <Input className='max-w-xs' aria-label='Search inquiries' placeholder='Search name, email, mobile…' value={search} onChange={filter(setSearch)} />
          <Select value={status || ALL_VALUE} onValueChange={selectFilter(setStatus)}>
            <SelectTrigger aria-label='Filter by status'>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL_VALUE}>All statuses</SelectItem>
              {LEAD_STATUSES.map((value) => (
                <SelectItem key={value} value={value}>
                  {value}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={source || ALL_VALUE} onValueChange={selectFilter(setSource)}>
            <SelectTrigger aria-label='Filter by source'>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL_VALUE}>All sources</SelectItem>
              {SOURCES.map((value) => (
                <SelectItem key={value} value={value}>
                  {SOURCE_LABELS[value]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={serviceId || ALL_VALUE} onValueChange={selectFilter(setServiceId)}>
            <SelectTrigger aria-label='Filter by service' className='max-w-56'>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL_VALUE}>All services</SelectItem>
              {serviceOptions.map((option) => (
                <SelectItem key={option.id} value={option.id}>
                  {option.title}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <label className='flex items-center gap-1 text-sm'>
            From
            <Input type='date' className='w-auto' aria-label='Received from' value={from} max={to || undefined} onChange={filter(setFrom)} />
          </label>
          <label className='flex items-center gap-1 text-sm'>
            To
            <Input type='date' className='w-auto' aria-label='Received until' value={to} min={from || undefined} onChange={filter(setTo)} />
          </label>
          {canExport && (
            <Button variant='outline' className='ms-auto' data-testid='export-leads-csv' disabled={exportCsv.isPending} onClick={() => exportCsv.mutate()}>
              <Download className='me-1 h-4 w-4' /> Export CSV
            </Button>
          )}
        </div>

        {leads.isLoading ? (
          <Skeleton className='h-48 w-full' />
        ) : leads.error ? (
          <LoadError error={leads.error} onRetry={() => void leads.refetch()} />
        ) : items.length === 0 ? (
          <EmptyState title='No inquiries found.' />
        ) : (
          <Card className='py-0'>
            <ul className='divide-y'>
              {items.map((lead) => (
                <LeadRow key={lead.id} lead={lead} />
              ))}
            </ul>
          </Card>
        )}
        {(total > 0 || page > 1) && (
          <ServerSidePagination
            currentPage={page}
            totalPages={pages}
            total={total}
            limit={pageSize}
            onPageChange={(next) => setPage(Math.min(Math.max(1, next), pages))}
            onPageSizeChange={(size) => {
              setPageSize(size)
              setPage(1)
            }}
          />
        )}
        <PrivacyCard />
      </div>
    </PageShell>
  )
}
