import { pickText, tr } from '@/i18n/tr'
import { useMutation, useQuery } from '@tanstack/react-query'
import { Download } from 'lucide-react'
import { toast } from 'sonner'
import { PermissionEnum } from '@repo/shared'
import { Button } from '@/components/ui/button'
import { PageActions } from '@/components/layout/page-actions'
import { ListToolbar } from '@/components/list-toolbar'
import { SearchInput } from '@/components/search-input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  SelectGroup,
} from '@/components/ui/select'
import { useHasPermission } from '@/hooks/use-has-permission'
import { apiErrorMessage } from '@/lib/api-error'
import { exportAdminApplicationsCsv, getJobs, type ApplicationFilters } from '@/lib/careers-api'
import { downloadFile } from '@/lib/download'
import { APPLICATION_STATUS_OPTIONS } from './application-status'

const ALL_VALUE = '__all__'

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
    onError: (err: unknown) => toast.error(apiErrorMessage(err, tr('Could not export the applications'))),
  })

  return (
    <>
      {canExport && (
        <PageActions>
          <Button variant='outline' disabled={exportCsv.isPending} onClick={() => exportCsv.mutate()}>
            <Download className='size-4' />
            {tr('Export CSV')}
          </Button>
        </PageActions>
      )}
      <ListToolbar
        className='mb-4'
        onClear={
          search || jobId || status
            ? () => {
                onSearch('')
                onJob('')
                onStatus('')
              }
            : undefined
        }
      >
        <SearchInput aria-label={tr('Search applications')} placeholder={tr('Search name, email, mobile…')} value={search} onChange={(e) => onSearch(e.target.value)} />
        <Select value={jobId || ALL_VALUE} onValueChange={(next) => onJob(next === ALL_VALUE ? '' : next)}>
          <SelectTrigger aria-label={tr('Filter by job')} className='max-w-56'>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              <SelectItem value={ALL_VALUE}>{tr('All jobs')}</SelectItem>
              {(jobs.data?.items ?? []).map((job) => (
                <SelectItem key={job.id} value={job.id}>
                  {pickText(job.title) || job.slug}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
        <Select value={status || ALL_VALUE} onValueChange={(next) => onStatus(next === ALL_VALUE ? '' : next)}>
          <SelectTrigger aria-label={tr('Filter by status')}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              <SelectItem value={ALL_VALUE}>{tr('All statuses')}</SelectItem>
              {APPLICATION_STATUS_OPTIONS.map((s) => (
                <SelectItem key={s.value} value={s.value}>
                  {s.label}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
      </ListToolbar>
    </>
  )
}
