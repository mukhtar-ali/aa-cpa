import { formatDateTime } from '@/i18n/format'
import { getLanguage } from '@/i18n/current'
import { pickText, tr } from '@/i18n/tr'
import { useState } from 'react'
import { Download, Eye, FileText, Inbox, Loader2, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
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
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { canMoveApplicationStatus, PermissionEnum, type JobApplicationModel } from '@repo/shared'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { AssigneeSelect } from '@/components/assignee-select'
import { DetailSheet } from '@/components/detail-sheet'
import { ListEmpty } from '@/components/list-empty'
import { RowAction } from '@/components/row-action'
import { TableSkeleton } from '@/components/table-skeleton'
import { useHasPermission } from '@/hooks/use-has-permission'
import { useSingleFlight } from '@/hooks/use-single-flight'
import {
  useAddJobApplicationNote,
  useDeleteJobApplication,
  useJobApplication,
  useUpdateJobApplication,
} from '../hooks/use-job-applications'
import { ApplicationsBulkBar, type BulkOutcome } from './applications-bulk-bar'
import { downloadResume } from '../lib/download-resume'
import { CvDialog } from './cv-dialog'
import { APPLICATION_STATUS_OPTIONS, applicationStatusLabel } from './application-status'

interface ApplicationsListProps {
  items: JobApplicationModel[]
  isLoading: boolean
  /** The filters and page on screen: a selection belongs to one of these. */
  view?: string
  /** True while the rows of the previous filter are still shown: they cannot be chosen. */
  isStale?: boolean
  /** A search or filter is on. */
  filtered?: boolean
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

/** One applicant in the list: who, which job, status and assignee. Everything else is in the side panel. */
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
  const [open, setOpen] = useState(false)
  const [viewingCv, setViewingCv] = useState(false)
  const name = applicantName(application)
  // Only a PDF can be shown in the browser; anything else is downloaded (FR-028).
  const isPdf = /\.pdf$/i.test(application.resumeName ?? '')
  const applied = `${application.language} · ${formatDateTime(application.createdAt, getLanguage())}`
  const cv = application.resumeName
    ? isPdf
      ? { icon: FileText, label: tr('View CV of {name}', { name }), open: () => setViewingCv(true) }
      : { icon: Download, label: tr('Download CV of {name}', { name }), open: () => void downloadResume(application.id) }
    : null

  return (
    <TableRow data-testid={`application-row-${application.id}`} data-state={selected ? 'selected' : undefined}>
      {onSelect && (
        <TableCell>
          <Checkbox aria-label={tr('Select {name}', { name })} checked={selected} disabled={selectDisabled} onCheckedChange={(checked) => onSelect(checked === true)} />
        </TableCell>
      )}
      <TableCell className='whitespace-normal'>
        <div className='w-48 [overflow-wrap:anywhere]'>
          <p className='font-medium'>
            <bdi>{name}</bdi>
          </p>
          <p className='text-xs text-muted-foreground'>
            <bdi>{application.email}</bdi>
          </p>
          <p className='text-xs text-muted-foreground'>
            <bdi dir='ltr'>{application.mobile}</bdi>
          </p>
        </div>
      </TableCell>
      <TableCell className='w-full whitespace-normal'>
        <div className='min-w-48'>
          <p>
            <bdi>{jobTitle(application)}</bdi>
          </p>
          <p className='text-xs text-muted-foreground'>{applied}</p>
        </div>
      </TableCell>
      <TableCell>
        {canUpdate ? (
          <Select value={application.status} disabled={update.isPending} onValueChange={(next) => update.mutate({ id: application.id, data: { status: next } })}>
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
        ) : (
          <Badge variant={STATUS_BADGE_VARIANT[application.status] ?? 'outline'}>{applicationStatusLabel(application.status)}</Badge>
        )}
      </TableCell>
      <TableCell>
        <AssigneeSelect
          area='applications'
          label={tr('Assignee of {name}', { name })}
          value={application.assignedToId}
          currentName={application.assignedTo?.name}
          disabled={!canUpdate || update.isPending}
          onChange={(assignedToId) => update.mutate({ id: application.id, data: { assignedToId } })}
        />
      </TableCell>
      <TableCell>
        <div className='flex justify-end gap-1'>
          {cv && <RowAction icon={cv.icon} label={cv.label} onClick={cv.open} />}
          {canErase && <RowAction icon={Trash2} destructive label={tr('Delete the application of {name}', { name })} onClick={() => onDelete(application.id)} />}
          <RowAction icon={Eye} label={tr('Details of {name}', { name })} aria-expanded={open} onClick={() => setOpen(true)} />
        </div>
        <DetailSheet open={open} onOpenChange={setOpen} title={name} description={<bdi>{jobTitle(application)}</bdi>}>
          <ApplicationDetails application={application} cv={cv} canUpdate={canUpdate} />
        </DetailSheet>
        {viewingCv && <CvDialog applicationId={application.id} name={name} onClose={() => setViewingCv(false)} />}
      </TableCell>
    </TableRow>
  )
}

/** Mounted only while the panel is open, so the single application is requested only then. */
function ApplicationDetails({
  application,
  cv,
  canUpdate,
}: {
  application: JobApplicationModel
  cv: { icon: React.ComponentType<{ className?: string }>; label: string; open: () => void } | null
  canUpdate: boolean
}) {
  const addNote = useAddJobApplicationNote()
  const [note, setNote] = useState('')
  // A double-click used to add the same note twice (ADM-30); the mutation reports its own errors.
  const addNoteOnce = useSingleFlight(async (body: string) => {
    await addNote
      .mutateAsync({ id: application.id, body })
      .then(() => setNote(''))
      .catch(() => undefined)
  })
  const detail = useJobApplication(application.id, true)
  const full = detail.data
  const name = applicantName(application)

  return (
    <>
      <p>
        <bdi>{application.email}</bdi> · <bdi dir='ltr'>{application.mobile}</bdi> · {application.language} · {formatDateTime(application.createdAt, getLanguage())}
      </p>
      {detail.isLoading && <p>{tr('Loading…')}</p>}
      {detail.error && <p className='text-destructive'>{tr('Could not load the details. Close and open them again.')}</p>}
      {application.linkedinUrl && (
        <p>
          {tr('LinkedIn:')}{' '}
          <a href={application.linkedinUrl} target='_blank' rel='noopener noreferrer' className='underline'>
            {application.linkedinUrl}
          </a>
        </p>
      )}
      {application.motivation && (
        <div>
          <p className='font-medium'>{tr('Motivation')}</p>
          <p className='whitespace-pre-wrap' dir='auto'>
            {application.motivation}
          </p>
        </div>
      )}
      {application.resumeName && cv && (
        <div className='flex flex-wrap items-center gap-2'>
          <p>
            {tr('CV:')}{' '}<bdi>{application.resumeName}</bdi> {tr('({size} KB)', { size: Math.max(1, Math.round(application.resumeSize / 1024)) })}
          </p>
          <RowAction icon={cv.icon} label={cv.label} onClick={cv.open} />
        </div>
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
                <li key={`${String(entry.at)}-${i}`} dir='auto'>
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
    </>
  )
}

export function ApplicationsList({ items, isLoading, view = '', isStale = false, filtered = false }: ApplicationsListProps) {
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

  if (isLoading) return <TableSkeleton columnCount={5} showPagination={false} />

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
      {items.length === 0 ? (
        <ListEmpty filtered={filtered} icon={Inbox} title={tr('No applications found.')} />
      ) : (
        <div className='rounded-md border'>
          <Table>
            <TableHeader>
              <TableRow>
                {canUpdate && (
                  <TableHead className='w-10'>
                    <Checkbox
                      aria-label={tr('Select all on this page')}
                      disabled={isStale}
                      checked={items.every((i) => chosen.has(i.id))}
                      onCheckedChange={(checked) => choose(items, checked === true)}
                    />
                  </TableHead>
                )}
                <TableHead>{tr('Applicant')}</TableHead>
                <TableHead>{tr('Job')}</TableHead>
                <TableHead>{tr('Status')}</TableHead>
                <TableHead>{tr('Assignee')}</TableHead>
                <TableHead className='text-end'>{tr('Actions')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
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
            </TableBody>
          </Table>
        </div>
      )}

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
