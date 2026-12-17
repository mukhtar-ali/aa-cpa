import { pickText, tr } from '@/i18n/tr'
import { useAreaAccess } from '@/hooks/use-area-access'
import { useState } from 'react'
import { useDebouncedValue } from '@/hooks/use-debounced-value'
import { keepPreviousData, useMutation, useQuery } from '@tanstack/react-query'
import { Download, Inbox } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  SelectGroup,
} from '@/components/ui/select'
import { Table, TableBody, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { TableSkeleton } from '@/components/table-skeleton'
import { ServerSidePagination } from '@/components/data-table/server-side-pagination'
import { ListEmpty } from '@/components/list-empty'
import { ListToolbar } from '@/components/list-toolbar'
import { SearchInput } from '@/components/search-input'
import { PageShell } from '@/components/layout/page-shell'
import { LoadError } from '@/components/load-error'
import { apiErrorMessage } from '@/lib/api-error'
import { DEFAULT_FOLLOW_UP_TEMPLATES } from '@repo/shared'
import { downloadFile } from '@/lib/download'
import { exportAdminLeadsCsv, getAdminLeads } from '@/lib/leads-api'
import { getAdminServices } from '@/lib/services-api'
import { getFollowUpTemplates } from '@/lib/system-api'
import { BulkBar, type BulkOutcome } from './components/bulk-bar'
import { LeadRow } from './components/lead-row'
import { LEAD_STATUSES, SOURCE_LABELS } from './lib/constants'
import { PrivacyCard } from './components/privacy-card'

const SOURCES = ['quote', 'contact', 'estimator', 'service_page']
const ALL_VALUE = '__all__'

export function Leads() {
  const access = useAreaAccess('leads')
  const canExport = access.export
  const templates = useQuery({ queryKey: ['follow-up-templates'], queryFn: getFollowUpTemplates, staleTime: 60_000 })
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
    onError: (err: unknown) => toast.error(apiErrorMessage(err, tr('Could not export the inquiries'))),
  })
  const items = leads.data?.items ?? []
  // The chosen leads belong to one view of the list: another filter or page starts with none.
  const view = JSON.stringify(params)
  const [selection, setSelection] = useState({ view, chosen: new Map<string, string>() })
  const [outcome, setOutcome] = useState<BulkOutcome | null>(null)
  if (selection.view !== view) {
    setSelection({ view, chosen: new Map() })
    setOutcome(null)
  }
  const chosen = selection.chosen
  const choose = (list: { id: string; fullName: string }[], on: boolean) => {
    const next = new Map(chosen)
    for (const lead of list) {
      if (on) next.set(lead.id, lead.fullName)
      else next.delete(lead.id)
    }
    setSelection({ view, chosen: next })
    setOutcome(null)
  }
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
    (item) => ({ id: item.id, title: pickText(item.title) || item.slug || item.id }),
  )

  return (
    <PageShell
      title={tr('Inquiries')}
      description={tr('Quote requests and contact messages sent from the website, with privacy (PDPL) tools.')}
      actions={
        canExport && (
          <Button variant='outline' data-testid='export-leads-csv' disabled={exportCsv.isPending} onClick={() => exportCsv.mutate()}>
            <Download className='size-4' />
            {tr('Export CSV')}
          </Button>
        )
      }
    >
      <div className='flex flex-col gap-4' data-testid='leads-feature'>
        <ListToolbar
          onClear={
            status || source || search || serviceId || from || to
              ? () => {
                  setStatus('')
                  setSource('')
                  setSearch('')
                  setServiceId('')
                  setFrom('')
                  setTo('')
                  setPage(1)
                }
              : undefined
          }
        >
          <SearchInput aria-label={tr('Search inquiries')} placeholder={tr('Search name, email, mobile…')} value={search} onChange={filter(setSearch)} />
          <Select value={status || ALL_VALUE} onValueChange={selectFilter(setStatus)}>
            <SelectTrigger aria-label={tr('Filter by status')}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                <SelectItem value={ALL_VALUE}>{tr('All statuses')}</SelectItem>
                {LEAD_STATUSES.map((value) => (
                  <SelectItem key={value} value={value}>
                    {value}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
          <Select value={source || ALL_VALUE} onValueChange={selectFilter(setSource)}>
            <SelectTrigger aria-label={tr('Filter by source')}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                <SelectItem value={ALL_VALUE}>{tr('All sources')}</SelectItem>
                {SOURCES.map((value) => (
                  <SelectItem key={value} value={value}>
                    {SOURCE_LABELS[value]}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
          <Select value={serviceId || ALL_VALUE} onValueChange={selectFilter(setServiceId)}>
            <SelectTrigger aria-label={tr('Filter by service')} className='max-w-56'>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                <SelectItem value={ALL_VALUE}>{tr('All services')}</SelectItem>
                {serviceOptions.map((option) => (
                  <SelectItem key={option.id} value={option.id}>
                    {option.title}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
          <label className='flex items-center gap-1 text-sm'>
            {tr('From')}
            <Input type='date' className='w-auto' aria-label={tr('Received from')} value={from} max={to || undefined} onChange={filter(setFrom)} />
          </label>
          <label className='flex items-center gap-1 text-sm'>
            {tr('To')}
            <Input type='date' className='w-auto' aria-label={tr('Received until')} value={to} min={from || undefined} onChange={filter(setTo)} />
          </label>
        </ListToolbar>

        {outcome && (
          <Alert variant={outcome.failed.length ? 'destructive' : 'default'} data-testid='lead-bulk-result'>
            <AlertDescription>
              {tr('{count} changed', { count: outcome.updated })}{outcome.failed.length ? tr(', {count} failed:', { count: outcome.failed.length }) : '.'}
              {outcome.failed.map((item) => (
                <span key={item.id} className='block'>
                  <bdi>{item.name}</bdi>: {item.error}
                </span>
              ))}
            </AlertDescription>
          </Alert>
        )}
        {access.update && chosen.size > 0 && (
          <BulkBar
            selected={chosen}
            onClear={() => setSelection({ view, chosen: new Map() })}
            onDone={(result) => {
              setSelection({ view, chosen: new Map() })
              setOutcome(result)
            }}
          />
        )}

        {leads.isLoading ? (
          <TableSkeleton columnCount={5} showPagination={false} />
        ) : leads.error ? (
          <LoadError error={leads.error} onRetry={() => void leads.refetch()} />
        ) : items.length === 0 ? (
          <ListEmpty filtered={Boolean(filters.status || filters.source || filters.q || filters.serviceId || filters.from || filters.to)} icon={Inbox} title={tr('No inquiries found.')} />
        ) : (
          <div className='rounded-md border'>
            <Table>
              <TableHeader>
                <TableRow>
                  {access.update && (
                    <TableHead className='w-10'>
                      <Checkbox
                        aria-label={tr('Select all on this page')}
                        disabled={leads.isPlaceholderData}
                        checked={items.every((lead) => chosen.has(lead.id))}
                        onCheckedChange={(checked) => choose(items, checked === true)}
                      />
                    </TableHead>
                  )}
                  <TableHead>{tr('Sender')}</TableHead>
                  <TableHead>{tr('Inquiry')}</TableHead>
                  <TableHead>{tr('Status')}</TableHead>
                  <TableHead>{tr('Assignee')}</TableHead>
                  <TableHead className='text-end'>{tr('Actions')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {items.map((lead) => (
                  <LeadRow
                    key={lead.id}
                    lead={lead}
                    templates={templates.data ?? DEFAULT_FOLLOW_UP_TEMPLATES}
                    selected={chosen.has(lead.id)}
                    onSelect={access.update ? (on) => choose([lead], on) : undefined}
                    // The rows of the previous filter stay on screen while the next ones load: they cannot be chosen.
                    selectDisabled={leads.isPlaceholderData}
                  />
                ))}
              </TableBody>
            </Table>
          </div>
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
