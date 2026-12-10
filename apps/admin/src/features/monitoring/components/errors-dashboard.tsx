/**
 * ErrorsDashboard Component
 *
 * Dashboard for error tracking and monitoring
 * Displays:
 * - Error list with pagination
 * - Error detail modal
 * - Error type filtering
 */
import { useState } from 'react'
import { AlertTriangle, Bug, Clock, ExternalLink } from 'lucide-react'
import { ServerSidePagination } from '@/components/data-table/server-side-pagination'
import { EmptyState } from '@/components/empty-state'
import { LoadError } from '@/components/load-error'
import { TableSkeleton } from '@/components/table-skeleton'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useErrors } from '../hooks/use-errors'
import type { ErrorType, MonitoringError } from '../types'

// ============= Error Type Icons =============

function getErrorIcon(type: ErrorType) {
  switch (type) {
    case 'error':
      return <Bug className='h-4 w-4' />
    case 'unhandledrejection':
      return <AlertTriangle className='h-4 w-4' />
    case 'api':
      return <ExternalLink className='h-4 w-4' />
  }
}

function getErrorBadgeVariant(
  type: ErrorType
): 'default' | 'destructive' | 'outline' {
  switch (type) {
    case 'error':
      return 'destructive'
    case 'unhandledrejection':
      return 'destructive'
    case 'api':
      return 'outline'
  }
}

// ============= Error List =============

interface ErrorListProps {
  type: ErrorType | 'all'
  page: number
  limit: number
  onPageChange: (page: number) => void
  onPageSizeChange: (pageSize: number) => void
  onErrorSelect: (error: MonitoringError) => void
}

function ErrorList({
  type,
  page,
  limit,
  onPageChange,
  onPageSizeChange,
  onErrorSelect,
}: ErrorListProps) {
  const { data, isLoading, error, refetch } = useErrors({ type, page, limit })

  if (isLoading) {
    return <TableSkeleton columnCount={5} rowCount={10} />
  }

  if (error) {
    return <LoadError error={error} onRetry={() => void refetch()} />
  }

  if (!data || data.data.length === 0) {
    return (
      <div className='rounded-md border'>
        <EmptyState
          icon={AlertTriangle}
          title='No errors recorded'
          description='JavaScript errors will appear here when they occur.'
        />
      </div>
    )
  }

  const totalPages = Math.max(1, data.totalPages)

  return (
    <div className='space-y-4'>
      {/* Error List */}
      <div className='rounded-md border'>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className='w-[36%]'>Message</TableHead>
              <TableHead className='w-[16%]'>Type</TableHead>
              <TableHead className='w-[26%]'>Page</TableHead>
              <TableHead className='w-[14%]'>Time</TableHead>
              <TableHead className='w-[8%] text-end'>
                <span className='sr-only'>Actions</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {data.data.map((item) => {
              const label = item.message || `Error ${item.id}`
              return (
                <TableRow key={item.id}>
                  <TableCell className='max-w-md'>
                    <button
                      type='button'
                      onClick={() => onErrorSelect(item)}
                      className='block max-w-full truncate rounded-xs text-start text-xs font-medium hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'
                    >
                      {label}
                    </button>
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant={getErrorBadgeVariant(item.type)}
                      className='flex w-fit items-center gap-1'
                    >
                      {getErrorIcon(item.type)}
                      {item.type}
                    </Badge>
                  </TableCell>
                  <TableCell className='max-w-xs truncate text-xs text-muted-foreground'>
                    {item.page}
                  </TableCell>
                  <TableCell className='text-xs text-muted-foreground'>
                    <span className='inline-flex items-center gap-1'>
                      <Clock className='h-3 w-3 shrink-0' />
                      {new Date(item.timestamp).toLocaleTimeString()}
                    </span>
                  </TableCell>
                  <TableCell className='text-end'>
                    <Button
                      variant='ghost'
                      size='icon'
                      className='h-7 w-7'
                      aria-label={`View details for ${label}`}
                      onClick={() => onErrorSelect(item)}
                    >
                      <ExternalLink className='h-3.5 w-3.5' />
                    </Button>
                  </TableCell>
                </TableRow>
              )
            })}
          </TableBody>
        </Table>
      </div>

      {/* Pagination */}
      {(data.total > 0 || page > 1) && (
        <ServerSidePagination
          currentPage={page}
          totalPages={totalPages}
          total={data.total}
          limit={limit}
          onPageChange={(next) =>
            onPageChange(Math.min(Math.max(1, next), totalPages))
          }
          onPageSizeChange={onPageSizeChange}
        />
      )}
    </div>
  )
}

// ============= Error Detail Modal =============

interface ErrorDetailModalProps {
  error: MonitoringError | null
  open: boolean
  onClose: () => void
}

function ErrorDetailModal({ error, open, onClose }: ErrorDetailModalProps) {
  if (!error) return null

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className='max-h-[80vh] max-w-2xl overflow-y-auto'>
        <DialogHeader>
          <div className='flex items-center gap-2'>
            {getErrorIcon(error.type)}
            <DialogTitle>Error details</DialogTitle>
          </div>
          <DialogDescription>Error ID: {error.id}</DialogDescription>
        </DialogHeader>

        <div className='space-y-4'>
          {/* Error Type */}
          <div>
            <div className='text-sm font-medium text-muted-foreground'>
              Type
            </div>
            <Badge variant={getErrorBadgeVariant(error.type)} className='mt-1'>
              {error.type}
            </Badge>
          </div>

          {/* Message */}
          <div>
            <div className='text-sm font-medium text-muted-foreground'>
              Message
            </div>
            <div className='mt-1 rounded-lg bg-muted p-3 font-mono text-sm'>
              {error.message}
            </div>
          </div>

          {/* Stack Trace */}
          {error.stack && (
            <div>
              <div className='text-sm font-medium text-muted-foreground'>
                Stack trace
              </div>
              <div className='mt-1 overflow-x-auto rounded-lg bg-muted p-3 font-mono text-xs'>
                <pre className='whitespace-pre-wrap'>{error.stack}</pre>
              </div>
            </div>
          )}

          {/* Page */}
          <div>
            <div className='text-sm font-medium text-muted-foreground'>
              Page
            </div>
            <div className='mt-1 font-mono text-sm'>{error.page}</div>
          </div>

          {/* Timestamp */}
          <div>
            <div className='text-sm font-medium text-muted-foreground'>
              Timestamp
            </div>
            <div className='mt-1 text-sm'>
              {new Date(error.timestamp).toLocaleString()}
            </div>
          </div>

          {/* Session ID */}
          <div>
            <div className='text-sm font-medium text-muted-foreground'>
              Session ID
            </div>
            <div className='mt-1 font-mono text-xs'>
              {'sessionId' in error
                ? (error as { sessionId: string }).sessionId
                : 'N/A'}
            </div>
          </div>

          {/* Context */}
          {error.context && Object.keys(error.context).length > 0 && (
            <div>
              <div className='text-sm font-medium text-muted-foreground'>
                Context
              </div>
              <div className='mt-1 rounded-lg bg-muted p-3 text-xs'>
                <pre className='whitespace-pre-wrap'>
                  {JSON.stringify(error.context, null, 2)}
                </pre>
              </div>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}

// ============= Main ErrorsDashboard Component =============

export function ErrorsDashboard() {
  const [type, setType] = useState<ErrorType | 'all'>('all')
  const [page, setPage] = useState(1)
  const [limit, setLimit] = useState(20)
  const [selectedError, setSelectedError] = useState<MonitoringError | null>(
    null
  )
  const [detailModalOpen, setDetailModalOpen] = useState(false)

  const handleTypeChange = (newType: ErrorType | 'all') => {
    setType(newType)
    setPage(1) // Reset to first page when changing type
  }

  const handlePageChange = (newPage: number) => {
    setPage(newPage)
  }

  const handlePageSizeChange = (newLimit: number) => {
    setLimit(newLimit)
    setPage(1)
  }

  const handleErrorSelect = (error: MonitoringError) => {
    setSelectedError(error)
    setDetailModalOpen(true)
  }

  return (
    <div className='space-y-6'>
      {/* Type Filter */}
      <div className='flex items-center justify-between'>
        <h2 className='text-lg font-semibold'>Error log</h2>

        <div className='flex items-center gap-4'>
          <div className='flex items-center gap-2'>
            <span className='text-sm text-muted-foreground'>Filter:</span>
            <Tabs
              value={type}
              onValueChange={(v) => handleTypeChange(v as ErrorType | 'all')}
            >
              <TabsList className='grid w-full grid-cols-4'>
                <TabsTrigger value='all'>All</TabsTrigger>
                <TabsTrigger value='error'>JS errors</TabsTrigger>
                <TabsTrigger value='api'>API errors</TabsTrigger>
                <TabsTrigger value='unhandledrejection'>Rejections</TabsTrigger>
              </TabsList>
            </Tabs>
          </div>
        </div>
      </div>

      {/* Error List */}
      <ErrorList
        type={type}
        page={page}
        limit={limit}
        onPageChange={handlePageChange}
        onPageSizeChange={handlePageSizeChange}
        onErrorSelect={handleErrorSelect}
      />

      {/* Error Detail Modal */}
      <ErrorDetailModal
        error={selectedError}
        open={detailModalOpen}
        onClose={() => {
          setDetailModalOpen(false)
          setSelectedError(null)
        }}
      />

      {/* Info Section */}
      <Card>
        <CardHeader>
          <CardTitle>About error tracking</CardTitle>
          <CardDescription>
            Understanding how errors are captured and displayed
          </CardDescription>
        </CardHeader>
        <CardContent className='space-y-4'>
          <div className='grid gap-4 md:grid-cols-3'>
            <div className='space-y-2'>
              <div className='font-medium'>JavaScript errors</div>
              <div className='text-sm text-muted-foreground'>
                Automatically captured from window.onerror. Includes full stack
                trace and contextual information.
              </div>
            </div>
            <div className='space-y-2'>
              <div className='font-medium'>API errors</div>
              <div className='text-sm text-muted-foreground'>
                Captured from failed API calls. Includes endpoint URL, status
                code, and response data.
              </div>
            </div>
            <div className='space-y-2'>
              <div className='font-medium'>Unhandled rejections</div>
              <div className='text-sm text-muted-foreground'>
                Captured from unhandled Promise rejections. Helps catch async
                errors that would otherwise be silent.
              </div>
            </div>
          </div>
          <div className='mt-4 rounded-lg bg-muted p-4 text-sm'>
            <p className='text-muted-foreground'>
              Errors are aggregated by type and date in the background. The raw
              error data is retained for 30 days to help with debugging
              production issues.
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
