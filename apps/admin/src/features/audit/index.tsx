import { useMemo, useState } from 'react'
import { useInfiniteQuery, useQuery } from '@tanstack/react-query'
import { Download, History, Search } from 'lucide-react'
import { AUDIT_TARGET_TYPES, PermissionEnum, type AuditEvent } from '@repo/shared'
import { toast } from 'sonner'
import { EmptyState } from '@/components/empty-state'
import { PageShell } from '@/components/layout/page-shell'
import { LoadError } from '@/components/load-error'
import { TableSkeleton } from '@/components/table-skeleton'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useDebouncedValue } from '@/hooks/use-debounced-value'
import { useHasPermission } from '@/hooks/use-has-permission'
import { exportAuditCsv, listAuditEvents } from '@/lib/audit-api'
import { downloadFile } from '@/lib/download'
import { getUsers } from '@/lib/users-api'
import { formatDateTime } from '@/i18n/format'
import { useLanguage } from '@/i18n/language-context'
import { useT } from '@/i18n/use-t'
import { AUDIT_ACTION_GROUPS, type AuditActionGroup } from './action-groups'
import { ANY, buildAuditFilters } from './filters'
import { AuditDetailSheet } from './components/audit-detail-sheet'
import { actorLabel, summaryLabel } from './labels'

/** The Audit Log (feature 005, Story 1): read-only, filterable, newest first, loaded a page at a time. */
export function AuditLog() {
  const t = useT()
  const language = useLanguage()
  const canExport = useHasPermission(PermissionEnum.AdminPortalAuditExport)
  const canListUsers = useHasPermission(PermissionEnum.AdminPortalUsersView)

  const [actorId, setActorId] = useState(ANY)
  const [action, setAction] = useState(ANY)
  const [targetType, setTargetType] = useState(ANY)
  const [search, setSearch] = useState('')
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')
  const [selected, setSelected] = useState<AuditEvent | null>(null)
  const [exporting, setExporting] = useState(false)
  const q = useDebouncedValue(search.trim(), 300)

  const filters = useMemo(
    () => buildAuditFilters({ actorId, action, targetType, q, fromDate, toDate }),
    [actorId, action, targetType, q, fromDate, toDate],
  )
  const hasFilters = Object.values(filters).some((value) => value !== undefined)

  const users = useQuery({
    queryKey: ['audit-actors'],
    queryFn: () => getUsers({ pageNumber: 1, pageSize: 100 }),
    enabled: canListUsers,
    staleTime: 5 * 60_000,
  })

  const events = useInfiniteQuery({
    queryKey: ['audit', filters],
    queryFn: ({ pageParam }) => listAuditEvents(filters, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (page) => page.nextCursor ?? undefined,
  })
  const items = events.data?.pages.flatMap((page) => page.items) ?? []

  const clearFilters = () => {
    setActorId(ANY)
    setAction(ANY)
    setTargetType(ANY)
    setSearch('')
    setFromDate('')
    setToDate('')
  }

  const handleExport = async () => {
    setExporting(true)
    try {
      downloadFile('audit-log.csv', await exportAuditCsv(filters))
    } catch {
      toast.error(t('audit.exportFailed'))
    } finally {
      setExporting(false)
    }
  }

  return (
    <PageShell
      title={t('audit.title')}
      description={t('audit.description')}
      actions={
        canExport ? (
          <Button variant='outline' size='sm' onClick={handleExport} disabled={exporting}>
            <Download className='size-4' />
            {t('audit.exportCsv')}
          </Button>
        ) : null
      }
    >
      <Card>
        <CardContent className='flex flex-col gap-4'>
          <div className='grid gap-3 md:grid-cols-3 xl:grid-cols-6'>
            <div className='relative md:col-span-3 xl:col-span-2'>
              <Search className='pointer-events-none absolute start-2.5 top-2.5 size-4 text-muted-foreground' />
              <Input
                aria-label={t('audit.filters.search')}
                placeholder={t('audit.filters.search')}
                className='ps-8'
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            {canListUsers && (
              <Select value={actorId} onValueChange={setActorId}>
                <SelectTrigger aria-label={t('audit.filters.actor')} className='w-full'>
                  <SelectValue placeholder={t('audit.filters.anyActor')} />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    <SelectItem value={ANY}>{t('audit.filters.anyActor')}</SelectItem>
                    {(users.data?.items ?? []).map((user) => (
                      <SelectItem key={user.id} value={user.id}>
                        {user.fullName || user.username}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            )}
            <Select value={action} onValueChange={setAction}>
              <SelectTrigger aria-label={t('audit.filters.action')} className='w-full'>
                <SelectValue placeholder={t('audit.filters.anyAction')} />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  <SelectItem value={ANY}>{t('audit.filters.anyAction')}</SelectItem>
                  {(Object.keys(AUDIT_ACTION_GROUPS) as AuditActionGroup[]).map((group) => (
                    <SelectGroup key={group}>
                      <SelectLabel>{t(`audit.groups.${group}`)}</SelectLabel>
                      {AUDIT_ACTION_GROUPS[group].map((value) => (
                        <SelectItem key={value} value={value}>
                          {t(`audit.actions.${value}` as never)}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
            <Select value={targetType} onValueChange={setTargetType}>
              <SelectTrigger aria-label={t('audit.filters.targetType')} className='w-full'>
                <SelectValue placeholder={t('audit.filters.anyTargetType')} />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  <SelectItem value={ANY}>{t('audit.filters.anyTargetType')}</SelectItem>
                  {AUDIT_TARGET_TYPES.map((value) => (
                    <SelectItem key={value} value={value}>
                      {t(`audit.targetTypes.${value}` as never)}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
            <div className='flex gap-2 md:col-span-3 xl:col-span-6'>
              <label className='flex items-center gap-2 text-sm'>
                <span className='text-muted-foreground'>{t('audit.filters.fromDate')}</span>
                <Input type='date' value={fromDate} max={toDate || undefined} onChange={(e) => setFromDate(e.target.value)} className='w-auto' />
              </label>
              <label className='flex items-center gap-2 text-sm'>
                <span className='text-muted-foreground'>{t('audit.filters.toDate')}</span>
                <Input type='date' value={toDate} min={fromDate || undefined} onChange={(e) => setToDate(e.target.value)} className='w-auto' />
              </label>
              {hasFilters && (
                <Button variant='ghost' size='sm' className='ms-auto' onClick={clearFilters}>
                  {t('common.clearFilters')}
                </Button>
              )}
            </div>
          </div>

          {events.isLoading ? (
            <TableSkeleton columnCount={5} rowCount={6} showPagination={false} />
          ) : events.error ? (
            <LoadError error={events.error} onRetry={() => void events.refetch()} />
          ) : items.length === 0 ? (
            <div className='rounded-md border'>
              <EmptyState
                icon={History}
                title={t('audit.empty.title')}
                description={hasFilters ? t('audit.empty.filtered') : t('audit.empty.none')}
              />
            </div>
          ) : (
            <>
              <div className='rounded-md border'>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{t('audit.columns.at')}</TableHead>
                      <TableHead>{t('audit.columns.actor')}</TableHead>
                      <TableHead>{t('audit.columns.action')}</TableHead>
                      <TableHead>{t('audit.columns.target')}</TableHead>
                      <TableHead>{t('audit.columns.summary')}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {items.map((event) => (
                      <TableRow
                        key={event.id}
                        className='cursor-pointer'
                        tabIndex={0}
                        onClick={() => setSelected(event)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault()
                            setSelected(event)
                          }
                        }}
                      >
                        <TableCell className='text-xs whitespace-nowrap'>{formatDateTime(event.at, language)}</TableCell>
                        <TableCell>{actorLabel(event, t)}</TableCell>
                        <TableCell>
                          <Badge variant={event.action === 'auth.sign_in.failure' ? 'destructive' : 'outline'}>
                            {t(`audit.actions.${event.action}` as never)}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <span className='text-muted-foreground'>{t(`audit.targetTypes.${event.targetType}` as never)}</span>
                          {event.targetLabel && <span className='ms-1'>{event.targetLabel}</span>}
                        </TableCell>
                        <TableCell className='text-xs text-muted-foreground'>{summaryLabel(event, t)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
              {events.hasNextPage && (
                <div className='flex justify-center'>
                  <Button variant='outline' size='sm' onClick={() => void events.fetchNextPage()} disabled={events.isFetchingNextPage}>
                    {events.isFetchingNextPage ? t('common.loading') : t('common.loadMore')}
                  </Button>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>

      <AuditDetailSheet event={selected} onOpenChange={(open) => !open && setSelected(null)} />
    </PageShell>
  )
}
