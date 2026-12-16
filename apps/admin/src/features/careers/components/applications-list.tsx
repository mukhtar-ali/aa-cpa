import { formatDateTime } from '@/i18n/format'
import { getLanguage } from '@/i18n/current'
import { pickText, tr } from '@/i18n/tr'
import { useState } from 'react'
import { ChevronDown, ChevronUp, Download, FileText, Loader2, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { Card } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  SelectGroup,
} from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { canMoveApplicationStatus, PermissionEnum, type JobApplicationModel } from '@repo/shared'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { AssigneeSelect } from '@/components/assignee-select'
import { EmptyState } from '@/components/empty-state'
import { useHasPermission } from '@/hooks/use-has-permission'
import { useSingleFlight } from '@/hooks/use-single-flight'
import {
  useAddJobApplicationNote,
  useDeleteJobApplication,
  useJobApplication,
  useUpdateJobApplication,
} from '../hooks/use-job-applications'
import { ApplicationsBulkBar, type BulkOutcome } from './applications-bulk-bar'
import { CvDialog, downloadResume } from './cv-dialog'
import { APPLICATION_STATUS_OPTIONS, applicationStatusLabel } from './application-status'

interface ApplicationsListProps {
  items: JobApplicationModel[]
  isLoading: boolean
  /** The filters and page on screen: a selection belongs to one of these. */
  view?: string
  /** True while the rows of the previous filter are still shown: they cannot be chosen. */
  isStale?: boolean
}

const STATUS_BADGE_VARIANT: Record<string, 'default' | 'secondary' | 'destructive' | 'outline'> = {
  pending: 'secondary',
  reviewed: 'outline',
  shortlisted: 'outline',
  interview: 'secondary',
  offer: 'default',
  hired: 'default',
  rejected: 'destructive',
}

const applicantName = (app: JobApplicationModel) => app.fullName || tr('Applicant')
const jobTitle = (app: JobApplicationModel) => pickText(app.job?.title) || tr('a job posting')

/** One applicant: summary line, status and assignee, and on demand the full details (FR-041, ADM-09). */
function ApplicationRow({
  application,
  onDelete,
  selected,
  onSelect,
  selectDisabled,
}: {
  application: JobApplicationModel
  onDelete: (id: string) => void
  selected: boolean
  /** Absent for users who cannot change applications: no checkbox. */
  onSelect?: (on: boolean) => void
  selectDisabled?: boolean
}) {
  const canUpdate = useHasPermission(PermissionEnum.AdminPortalApplicationsUpdate)
  const canErase = useHasPermission(PermissionEnum.AdminPortalApplicationsErase)
  const update = useUpdateJobApplication()
  const addNote = useAddJobApplicationNote()
  const [open, setOpen] = useState(false)
  const [viewingCv, setViewingCv] = useState(false)
  const [note, setNote] = useState('')
  // A double-click used to add the same note twice (ADM-30); the mutation reports its own errors.
  const addNoteOnce = useSingleFlight(async (body: string) => {
    await addNote
      .mutateAsync({ id: application.id, body })
      .then(() => setNote(''))
      .catch(() => undefined)
  })
  const detail = useJobApplication(application.id, open)
  const name = applicantName(application)
  const full = detail.data
  // Only a PDF can be shown in the browser; anything else is downloaded (FR-028).
  const isPdf = /\.pdf$/i.test(application.resumeName ?? '')

  return (
    <Card className='gap-9 p-4' data-testid={`application-row-${application.id}`}>
      <div className='flex flex-wrap items-start justify-between gap-3'>
        <div className='flex min-w-0 items-start gap-3'>
          {onSelect && (
            <Checkbox
              className='mt-1'
              aria-label={tr('Select {name}', { name })}
              checked={selected}
              disabled={selectDisabled}
              onCheckedChange={(checked) => onSelect(checked === true)}
            />
          )}
          <div className='min-w-0'>
            <p className='font-medium' dir='auto'>
              {name}
            </p>
            <p className='text-xs text-muted-foreground [overflow-wrap:anywhere]'>
              <bdi>{application.email}</bdi> · <bdi dir='ltr'>{application.mobile}</bdi>{' '}{tr('· applying for')}{' '}<bdi>{jobTitle(application)}</bdi> ·{' '}
              {application.language} · {formatDateTime(application.createdAt, getLanguage())}
            </p>
          </div>
        </div>
        <div className='flex flex-wrap items-center gap-2'>
          <Badge variant={STATUS_BADGE_VARIANT[application.status] ?? 'outline'} className='capitalize'>
            {applicationStatusLabel(application.status)}
          </Badge>
          {canUpdate && (
            <Select
              value={application.status}
              disabled={update.isPending}
              onValueChange={(next) => update.mutate({ id: application.id, data: { status: next } })}
            >
              <SelectTrigger size='sm' aria-label={tr('Status of {name}', { name })}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {/* Only the current status and the moves the API accepts (ADM-09). */}
                <SelectGroup>
                  {APPLICATION_STATUS_OPTIONS.filter((s) => canMoveApplicationStatus(application.status, s.value)).map((s) => (
                    <SelectItem key={s.value} value={s.value}>
                      {s.label}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          )}
          <AssigneeSelect
            area='applications'
            label={tr('Assignee of {name}', { name })}
            value={application.assignedToId}
            currentName={application.assignedTo?.name}
            disabled={!canUpdate || update.isPending}
            onChange={(assignedToId) => update.mutate({ id: application.id, data: { assignedToId } })}
          />
          {application.resumeName &&
            (isPdf ? (
              <Button variant='ghost' size='icon' title={tr('View CV')} aria-label={tr('View CV of {name}', { name })} onClick={() => setViewingCv(true)}>
                <FileText className='size-4' />
              </Button>
            ) : (
              <Button variant='ghost' size='icon' title={tr('Download CV')} aria-label={tr('Download CV of {name}', { name })} onClick={() => void downloadResume(application.id)}>
                <Download className='size-4' />
              </Button>
            ))}
          {canErase && (
            <Button variant='ghost' size='icon' aria-label={tr('Delete the application of {name}', { name })} onClick={() => onDelete(application.id)}>
              <Trash2 className='size-4 text-destructive' />
            </Button>
          )}
          <Button variant='outline' size='sm' aria-expanded={open} aria-label={tr('Details of {name}', { name })} onClick={() => setOpen(!open)}>
            {open ? <ChevronUp className='size-4' /> : <ChevronDown className='size-4' />}
          </Button>
        </div>
      </div>

      {open && (
        <div className='flex flex-col gap-3 rounded-md bg-muted/40 p-3 text-sm'>
          {detail.isLoading && <p>{tr('Loading…')}</p>}
          {detail.error && <p className='text-destructive'>{tr('Could not load the details. Close and open them again.')}</p>}
          {application.linkedinUrl && (
            <p>
              {tr('LinkedIn:')}{' '}
              <a href={application.linkedinUrl} target='_blank' rel='noopener noreferrer' className='underline [overflow-wrap:anywhere]'>
                {application.linkedinUrl}
              </a>
            </p>
          )}
          {application.motivation && (
            <div>
              <p className='font-medium'>{tr('Motivation')}</p>
              <p className='whitespace-pre-wrap [overflow-wrap:anywhere]' dir='auto'>
                {application.motivation}
              </p>
            </div>
          )}
          {application.resumeName && (
            <p>
              {tr('CV:')}{' '}<bdi>{application.resumeName}</bdi> {tr('({size} KB)', { size: Math.max(1, Math.round(application.resumeSize / 1024)) })}
            </p>
          )}
          {full && (
            <p>
              {tr('Consent:')}{' '}
              {full.consentRecord
                ? tr('policy {policyVersion}, {value}', { policyVersion: full.consentRecord.policyVersion, value: formatDateTime(full.consentRecord.consentedAt, getLanguage()) })
                : tr('no consent record found')}
            </p>
          )}
          {full && (
            <div>
              <p className='font-medium'>{tr('Notes')}</p>
              {full.notes.length === 0 ? (
                <p className='text-muted-foreground'>{tr('No notes yet.')}</p>
              ) : (
                <ul className='flex flex-col gap-1'>
                  {full.notes.map((entry, i) => (
                    <li key={`${String(entry.at)}-${i}`} dir='auto' className='[overflow-wrap:anywhere]'>
                      {formatDateTime(entry.at, getLanguage())} · {entry.authorName ?? tr('Staff')}: {entry.body}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
          {canUpdate && (
            <form
              className='flex gap-2'
              onSubmit={(e) => {
                e.preventDefault()
                if (!note.trim()) return toast.error(tr('Write the note first'))
                void addNoteOnce(note.trim())
              }}
            >
              <Input aria-label={tr('Internal note on {name}', { name })} placeholder={tr('Add an internal note…')} value={note} onChange={(e) => setNote(e.target.value)} />
              <Button type='submit' size='sm' disabled={addNote.isPending}>
                {tr('Add note')}
              </Button>
            </form>
          )}
        </div>
      )}
      {viewingCv && <CvDialog applicationId={application.id} name={name} onClose={() => setViewingCv(false)} />}
    </Card>
  )
}

export function ApplicationsList({ items, isLoading, view = '', isStale = false }: ApplicationsListProps) {
  const canUpdate = useHasPermission(PermissionEnum.AdminPortalApplicationsUpdate)
  const deleteApplication = useDeleteJobApplication()
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null)
  const [selection, setSelection] = useState({ view, chosen: new Map<string, { name: string; status: string }>() })
  const [outcome, setOutcome] = useState<BulkOutcome | null>(null)
  // Another filter or page starts with nothing chosen.
  if (selection.view !== view) {
    setSelection({ view, chosen: new Map() })
    setOutcome(null)
  }
  const chosen = selection.chosen
  const choose = (list: JobApplicationModel[], on: boolean) => {
    const next = new Map(chosen)
    for (const application of list) {
      if (on) next.set(application.id, { name: applicantName(application), status: application.status })
      else next.delete(application.id)
    }
    setSelection({ view, chosen: next })
    setOutcome(null)
  }

  if (isLoading) {
    return (
      <div className='flex flex-col gap-2'>
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className='h-20 w-full' />
        ))}
      </div>
    )
  }


  const pendingDelete = items.find((i) => i.id === pendingDeleteId) ?? null

  // A chosen row's status may have changed since it was ticked (someone's own menu): take the one on screen.
  const current = new Map(
    [...chosen].map(([id, entry]) => [id, { ...entry, status: items.find((i) => i.id === id)?.status ?? entry.status }]),
  )

  return (
    <div className='flex flex-col gap-2'>
      {outcome && (
        <Alert variant={outcome.failed.length ? 'destructive' : 'default'} data-testid='application-bulk-result'>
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
      {canUpdate && chosen.size > 0 && (
        <ApplicationsBulkBar
          selected={current}
          onClear={() => setSelection({ view, chosen: new Map() })}
          onDone={(result) => {
            setSelection({ view, chosen: new Map() })
            setOutcome(result)
          }}
        />
      )}
      {items.length === 0 && <EmptyState title={tr('No applications found.')} />}
      {canUpdate && items.length > 0 && (
        <label className='flex items-center gap-2 px-4 text-sm'>
          <Checkbox disabled={isStale} checked={items.every((i) => chosen.has(i.id))} onCheckedChange={(checked) => choose(items, checked === true)} />
          {tr('Select all on this page')}
        </label>
      )}
      {items.map((application) => (
        <ApplicationRow
          key={application.id}
          application={application}
          onDelete={setPendingDeleteId}
          selected={chosen.has(application.id)}
          onSelect={canUpdate ? (on) => choose([application], on) : undefined}
          selectDisabled={isStale}
        />
      ))}

      {pendingDelete && (
        <ConfirmDialog
          open={!!pendingDelete}
          onOpenChange={(state) => {
            if (!deleteApplication.isPending && !state) setPendingDeleteId(null)
          }}
          handleConfirm={async () => {
            await deleteApplication.mutateAsync(pendingDelete.id)
            setPendingDeleteId(null)
          }}
          title={<span className='text-destructive'>{tr('Delete application')}</span>}
          desc={tr('Delete the application from {value}, with their CV, consent record and the emails about it? This cannot be undone.', { value: applicantName(pendingDelete) })}
          confirmText={
            <>
              {deleteApplication.isPending && <Loader2 className='size-4 animate-spin' />}
              {deleteApplication.isPending ? tr('Deleting...') : tr('Delete')}
            </>
          }
          isLoading={deleteApplication.isPending}
          destructive
        />
      )}
    </div>
  )
}
