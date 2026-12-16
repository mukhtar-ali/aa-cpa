import { tr } from '@/i18n/tr'
import { useAreaAccess } from '@/hooks/use-area-access'
import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Plus,
  Upload,
  Download,
  Pencil,
  Trash2,
  ArrowRightLeft,
} from 'lucide-react'
import {
  type RedirectAdmin,
  type RedirectFilter,
  type RedirectForm,
} from '@repo/shared'
import { toast } from 'sonner'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { ServerSidePagination } from '@/components/data-table/server-side-pagination'
import { ListEmpty } from '@/components/list-empty'
import { ListToolbar } from '@/components/list-toolbar'
import { PageShell } from '@/components/layout/page-shell'
import { LoadError } from '@/components/load-error'
import { TableSkeleton } from '@/components/table-skeleton'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { RowAction } from '@/components/row-action'
import { SearchInput } from '@/components/search-input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  SelectGroup,
} from '@/components/ui/select'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { useDebouncedValue } from '@/hooks/use-debounced-value'
import { redirectsApi } from './api'
import { RedirectDialog } from './components/redirect-dialog'
import { RedirectImportDialog } from './components/redirect-import-dialog'

export function Redirects() {
  const access = useAreaAccess('redirects')
  const queryClient = useQueryClient()
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)
  const [search, setSearch] = useState('')
  const debouncedSearch = useDebouncedValue(search.trim(), 300)
  const [prevSearch, setPrevSearch] = useState(debouncedSearch)
  if (debouncedSearch !== prevSearch) {
    setPrevSearch(debouncedSearch)
    if (page !== 1) setPage(1)
  }

  const [sourceFilter, setSourceFilter] = useState<string>('all')
  const [typeFilter, setTypeFilter] = useState<string>('all')

  // Dialogs state
  const [isDialogOpen, setIsDialogOpen] = useState(false)
  const [dialogSession, setDialogSession] = useState(0)
  const [editingItem, setEditingItem] = useState<RedirectAdmin | null>(null)
  const [isImportOpen, setIsImportOpen] = useState(false)

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['redirects', page, pageSize, debouncedSearch, sourceFilter, typeFilter],
    queryFn: () =>
      redirectsApi.list({
        pageNumber: page,
        pageSize,
        search: debouncedSearch || undefined,
        source:
          sourceFilter !== 'all'
            ? (sourceFilter as RedirectFilter['source'])
            : undefined,
        type:
          typeFilter !== 'all'
            ? (typeFilter as RedirectFilter['type'])
            : undefined,
      }),
  })
  const items: RedirectAdmin[] = data?.items ?? []
  const total = data?.total ?? 0
  const fetchRedirects = () =>
    queryClient.invalidateQueries({ queryKey: ['redirects'] })

  const openCreateDialog = () => {
    setEditingItem(null)
    setDialogSession((n) => n + 1)
    setIsDialogOpen(true)
  }

  const handleSave = async (formData: RedirectForm) => {
    if (editingItem) {
      await redirectsApi.update(editingItem.id, formData)
    } else {
      await redirectsApi.create(formData)
    }
    await fetchRedirects()
  }

  // Asked with the app's own dialog, not the browser's confirm box (ADM-41).
  const [importSession, setImportSession] = useState(0)
  const [pendingDelete, setPendingDelete] = useState<{
    id: string
    fromPath: string
  } | null>(null)
  const handleDelete = (id: string, fromPath: string) =>
    setPendingDelete({ id, fromPath })
  const confirmDelete = async () => {
    if (!pendingDelete) return
    try {
      await redirectsApi.delete(pendingDelete.id)
      await fetchRedirects()
      toast.success(tr('Redirect deleted'))
    } catch (err) {
      console.error('Failed to delete redirect:', err)
      toast.error(tr('Failed to delete redirect.'))
    } finally {
      setPendingDelete(null)
    }
  }

  const handleExport = async () => {
    try {
      const blob = await redirectsApi.exportCsv()
      const url = window.URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = 'redirects.csv'
      document.body.appendChild(a)
      a.click()
      a.remove()
      window.URL.revokeObjectURL(url)
    } catch (err) {
      console.error('Failed to export CSV:', err)
      toast.error(tr('Failed to export redirects CSV.'))
    }
  }

  const totalPages = Math.ceil(total / pageSize) || 1
  const hasActiveFilters =
    Boolean(debouncedSearch) || sourceFilter !== 'all' || typeFilter !== 'all'

  return (
    <PageShell
      title={tr('Redirects')}
      description={tr('Manage 308 permanent and 307 temporary redirects, legacy URL mappings, and CSV import/export.')}
      actions={
        <>
          <Button variant='outline' onClick={handleExport}>
            <Download className='size-4' />
            {tr('Export CSV')}
          </Button>
          {access.create && (
            <Button
              variant='outline'
              onClick={() => {
                setImportSession((n) => n + 1)
                setIsImportOpen(true)
              }}
            >
              <Upload className='size-4' />
              {tr('Import CSV')}
            </Button>
          )}
          {access.create && (
            <Button onClick={openCreateDialog}>
              <Plus className='size-4' />
              {tr('Add redirect')}
            </Button>
          )}
        </>
      }
    >
      <div className='flex flex-col gap-4'>
          <ListToolbar
            onClear={
              hasActiveFilters || search
                ? () => {
                    setSearch('')
                    setTypeFilter('all')
                    setSourceFilter('all')
                    setPage(1)
                  }
                : undefined
            }
          >
            <SearchInput
              aria-label={tr('Search redirects')}
              placeholder={tr('Search by from or to path...')}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />

              <Select
                value={typeFilter}
                onValueChange={(val) => {
                  setTypeFilter(val)
                  setPage(1)
                }}
              >
                <SelectTrigger className='w-[140px]' aria-label={tr('Filter by type')}>
                  <SelectValue placeholder={tr('Type')} />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    <SelectItem value='all'>{tr('All types')}</SelectItem>
                    <SelectItem value='permanent'>{tr('Permanent (308)')}</SelectItem>
                    <SelectItem value='temporary'>{tr('Temporary (307)')}</SelectItem>
                  </SelectGroup>
                </SelectContent>
              </Select>

              <Select
                value={sourceFilter}
                onValueChange={(val) => {
                  setSourceFilter(val)
                  setPage(1)
                }}
              >
                <SelectTrigger
                  className='w-[150px]'
                  aria-label={tr('Filter by source')}
                >
                  <SelectValue placeholder={tr('Source')} />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    <SelectItem value='all'>{tr('All sources')}</SelectItem>
                    <SelectItem value='manual'>{tr('Manual')}</SelectItem>
                    <SelectItem value='legacy_import'>{tr('Legacy import')}</SelectItem>
                    <SelectItem value='slug_change'>{tr('Slug change')}</SelectItem>
                  </SelectGroup>
                </SelectContent>
              </Select>
          </ListToolbar>

          {/* Table / Loading / Error / Empty */}
          {isLoading ? (
            <TableSkeleton columnCount={6} rowCount={5} showPagination={false} />
          ) : error ? (
            <LoadError error={error} onRetry={() => void refetch()} />
          ) : items.length === 0 ? (
            <ListEmpty
              filtered={hasActiveFilters}
              icon={ArrowRightLeft}
              title={tr('No redirects found')}
              description={tr('Create your first redirect rule or import them from a CSV file.')}
              action={
                access.create && (
                  <Button size='sm' onClick={openCreateDialog}>
                    <Plus className='size-4' />
                    {tr('Add redirect')}
                  </Button>
                )
              }
            />
          ) : (
            <>
              <div className='rounded-md border'>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className='w-[30%]'>
                        {tr('Source path (from)')}
                      </TableHead>
                      <TableHead className='w-[30%]'>{tr('Target (to)')}</TableHead>
                      <TableHead className='w-[12%]'>{tr('Type')}</TableHead>
                      <TableHead className='w-[12%]'>{tr('Source')}</TableHead>
                      <TableHead className='w-[8%] text-center'>{tr('Hits')}</TableHead>
                      <TableHead className='w-[8%] text-end'>{tr('Actions')}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {items.map((item) => (
                      <TableRow key={item.id}>
                        <TableCell className='font-mono text-xs font-semibold'>
                          {item.fromPath}
                        </TableCell>
                        <TableCell className='font-mono text-xs text-muted-foreground'>
                          {item.toPath}
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant={
                              item.type === 'permanent'
                                ? 'default'
                                : 'secondary'
                            }
                          >
                            {item.type === 'permanent'
                              ? tr('308 permanent')
                              : tr('307 temporary')}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <Badge variant='outline' className='text-xs'>
                            {item.source === 'legacy_import'
                              ? tr('Legacy')
                              : item.source === 'slug_change'
                                ? tr('Slug change')
                                : tr('Manual')}
                          </Badge>
                        </TableCell>
                        <TableCell className='text-center font-mono text-xs'>
                          {item.hits}
                        </TableCell>
                        <TableCell className='text-end'>
                          <div className='flex justify-end gap-1'>
                            {access.update && (
                              <RowAction
 icon={Pencil}
 label={tr('Edit redirect {fromPath}', { fromPath: item.fromPath })}
 onClick={() => {
                                  setEditingItem(item)
                                  setDialogSession((n) => n + 1)
                                  setIsDialogOpen(true)
                                }}
 />
                            )}
                            {access.delete && (
                              <RowAction icon={Trash2} destructive label={tr('Delete redirect {fromPath}', { fromPath: item.fromPath })} onClick={() => handleDelete(item.id, item.fromPath)} />
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              {(total > 0 || page > 1) && (
                <ServerSidePagination
                  currentPage={page}
                  totalPages={totalPages}
                  total={total}
                  limit={pageSize}
                  onPageChange={(next) =>
                    setPage(Math.min(Math.max(1, next), totalPages))
                  }
                  onPageSizeChange={(nextSize) => {
                    setPageSize(nextSize)
                    setPage(1)
                  }}
                />
              )}
            </>
          )}
      </div>

      {/* Dialogs */}
      <RedirectDialog
        key={dialogSession}
        open={isDialogOpen}
        onOpenChange={setIsDialogOpen}
        redirect={editingItem}
        onSave={handleSave}
      />

      <ConfirmDialog
        open={pendingDelete !== null}
        onOpenChange={(open) => !open && setPendingDelete(null)}
        title={tr('Delete this redirect?')}
        desc={
          <>
            {tr('The redirect from')}{' '}<code>{pendingDelete?.fromPath}</code>{' '}{tr('will stop working.')}
          </>
        }
        confirmText={tr('Delete')}
        destructive
        handleConfirm={confirmDelete}
      />
      {/* A new key per opening: the dialog starts clean instead of showing the last attempt's errors (ADM-41). */}
      <RedirectImportDialog
        key={importSession}
        open={isImportOpen}
        onOpenChange={setIsImportOpen}
        onImport={redirectsApi.importCsv}
        onSuccess={() => {
          setPage(1)
          void fetchRedirects()
        }}
      />
    </PageShell>
  )
}
