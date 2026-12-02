import { useMutation, useQuery } from '@tanstack/react-query'
import { Download } from 'lucide-react'
import { toast } from 'sonner'
import { PermissionEnum } from '@repo/shared'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useHasPermission } from '@/hooks/use-has-permission'
import { apiErrorMessage } from '@/lib/api-error'
import { exportAdminApplicationsCsv, getJobs, type ApplicationFilters } from '@/lib/careers-api'
import { downloadFile } from '@/lib/download'
import { APPLICATION_STATUS_OPTIONS } from './applications-list'

type Props = {
  search: string
  jobId: string
  status: string
  /** The filters the list is using now (search after the typing pause); the export follows them. */
  applied: ApplicationFilters
  onSearch: (value: string) => void
  onJob: (value: string) => void
  onStatus: (value: string) => void
}

const selectClass = 'rounded-md border bg-background px-3 py-2 text-sm'

/** Search, job and status filters and the CSV export for applications (FR-041, ADM-09). */
export function ApplicationsToolbar({ search, jobId, status, applied, onSearch, onJob, onStatus }: Props) {
  const canExport = useHasPermission(PermissionEnum.AdminPortalApplicationsExport)
  const jobs = useQuery({
    queryKey: ['jobs', 'application-filter'],
    queryFn: () => getJobs({ pageNumber: 1, pageSize: 100 } as never),
    staleTime: 60_000,
  })
  const exportCsv = useMutation({
    mutationFn: () => exportAdminApplicationsCsv(applied),
    onSuccess: (file) => downloadFile('applications.csv', file),
    onError: (err: unknown) => toast.error(apiErrorMessage(err, 'Could not export the applications')),
  })

  return (
    <div className='mb-4 flex flex-wrap items-center gap-2'>
      <Input
        className='max-w-xs'
        aria-label='Search applications'
        placeholder='Search name, email, mobile…'
        value={search}
        onChange={(e) => onSearch(e.target.value)}
      />
      <select aria-label='Filter by job' className={`${selectClass} max-w-56`} value={jobId} onChange={(e) => onJob(e.target.value)}>
        <option value=''>All jobs</option>
        {(jobs.data?.items ?? []).map((job) => (
          <option key={job.id} value={job.id}>
            {job.title?.en || job.title?.ar || job.slug}
          </option>
        ))}
      </select>
      <select aria-label='Filter by status' className={selectClass} value={status} onChange={(e) => onStatus(e.target.value)}>
        <option value=''>All statuses</option>
        {APPLICATION_STATUS_OPTIONS.map((s) => (
          <option key={s.value} value={s.value}>
            {s.label}
          </option>
        ))}
      </select>
      {canExport && (
        <Button variant='outline' className='ms-auto' disabled={exportCsv.isPending} onClick={() => exportCsv.mutate()}>
          <Download className='me-1 h-4 w-4' /> Export CSV
        </Button>
      )}
    </div>
  )
}
