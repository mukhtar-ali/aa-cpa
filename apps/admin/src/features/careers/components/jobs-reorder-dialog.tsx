import { ReorderDialog } from '@/components/cms/ReorderDialog'
import { displayTitle } from '@/lib/display-title'
import { getJobs } from '@/lib/careers-api'
import { useT } from '@/i18n/use-t'
import { useReorderJobs } from '../hooks/use-jobs'

type Props = { open: boolean; onOpenChange: (open: boolean) => void }

/** Puts the job postings in the order the careers page shows them (ADM-28), with the shared reorder dialog. */
export function JobsReorderDialog({ open, onOpenChange }: Props) {
  const t = useT()
  const reorder = useReorderJobs()
  return (
    <ReorderDialog
      open={open}
      onOpenChange={onOpenChange}
      title={t('reorder.titles.jobs')}
      queryKey={['jobs']}
      load={async () => (await getJobs({ pageNumber: 1, pageSize: 500 })).items}
      save={(items) => reorder.mutateAsync(items)}
      renderLabel={(job) => displayTitle(job.title, job.slug)}
    />
  )
}
