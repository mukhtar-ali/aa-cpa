import { useState } from 'react'
import { ChevronDown, ChevronUp, FileText, Loader2, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { Card } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { canMoveApplicationStatus, PermissionEnum, type JobApplicationModel } from '@repo/shared'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { AssigneeSelect } from '@/components/assignee-select'
import { EmptyState } from '@/components/empty-state'
import { useHasPermission } from '@/hooks/use-has-permission'
import { useSingleFlight } from '@/hooks/use-single-flight'
import { getJobApplicationResumeLink } from '@/lib/careers-api'
import {
  useAddJobApplicationNote,
  useDeleteJobApplication,
  useJobApplication,
  useUpdateJobApplication,
} from '../hooks/use-job-applications'

interface ApplicationsListProps {
  items: JobApplicationModel[]
  isLoading: boolean
}

export const APPLICATION_STATUS_OPTIONS = [
  { value: 'pending', label: 'Pending' },
  { value: 'reviewed', label: 'Reviewed' },
  { value: 'shortlisted', label: 'Shortlisted' },
  { value: 'interview', label: 'Interview' },
  { value: 'offer', label: 'Offer' },
  { value: 'hired', label: 'Hired' },
  { value: 'rejected', label: 'Rejected' },
] as const

const STATUS_BADGE_VARIANT: Record<string, 'default' | 'secondary' | 'destructive' | 'outline'> = {
  pending: 'secondary',
  reviewed: 'outline',
  shortlisted: 'outline',
  interview: 'secondary',
  offer: 'default',
  hired: 'default',
  rejected: 'destructive',
}

// Opened through the API so each view is logged. The tab is opened first (inside the click) so pop-up blockers
// allow it, then pointed at the short-lived link.
async function openResume(id: string) {
  const tab = window.open('about:blank', '_blank')
  try {
    const { url } = await getJobApplicationResumeLink(id)
    if (tab) {
      tab.opener = null
      tab.location.href = url
    } else {
      window.location.assign(url)
    }
  } catch {
    tab?.close()
    toast.error('Could not open the CV. Please try again.')
  }
}

const applicantName = (app: JobApplicationModel) => app.fullName || 'Applicant'
const jobTitle = (app: JobApplicationModel) => app.job?.title?.en || app.job?.title?.ar || 'a job posting'

/** One applicant: summary line, status and assignee, and on demand the full details (FR-041, ADM-09). */
function ApplicationRow({ application, onDelete }: { application: JobApplicationModel; onDelete: (id: string) => void }) {
  const canUpdate = useHasPermission(PermissionEnum.AdminPortalApplicationsUpdate)
  const canErase = useHasPermission(PermissionEnum.AdminPortalApplicationsErase)
  const update = useUpdateJobApplication()
  const addNote = useAddJobApplicationNote()
  const [open, setOpen] = useState(false)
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

  return (
    <Card className='space-y-3 p-4' data-testid={`application-row-${application.id}`}>
      <div className='flex flex-wrap items-start justify-between gap-3'>
        <div className='min-w-0'>
          <p className='font-medium' dir='auto'>
            {name}
          </p>
          <p className='text-xs text-muted-foreground'>
            <bdi>{application.email}</bdi> · <bdi dir='ltr'>{application.mobile}</bdi> · applying for <bdi>{jobTitle(application)}</bdi> ·{' '}
            {application.language} · {new Date(application.createdAt).toLocaleString()}
          </p>
        </div>
        <div className='flex flex-wrap items-center gap-2'>
          <Badge variant={STATUS_BADGE_VARIANT[application.status] ?? 'outline'} className='capitalize'>
            {application.status}
          </Badge>
          {canUpdate && (
            <Select
              value={application.status}
              disabled={update.isPending}
              onValueChange={(next) => update.mutate({ id: application.id, data: { status: next } })}
            >
              <SelectTrigger size='sm' aria-label={`Status of ${name}`}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {/* Only the current status and the moves the API accepts (ADM-09). */}
                {APPLICATION_STATUS_OPTIONS.filter((s) => canMoveApplicationStatus(application.status, s.value)).map((s) => (
                  <SelectItem key={s.value} value={s.value}>
                    {s.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
          <AssigneeSelect
            area='applications'
            label={`Assignee of ${name}`}
            value={application.assignedToId}
            currentName={application.assignedTo?.name}
            disabled={!canUpdate || update.isPending}
            onChange={(assignedToId) => update.mutate({ id: application.id, data: { assignedToId } })}
          />
          {application.resumeName && (
            <Button variant='ghost' size='icon' title='View CV' aria-label={`View CV of ${name}`} onClick={() => void openResume(application.id)}>
              <FileText className='h-4 w-4' />
            </Button>
          )}
          {canErase && (
            <Button variant='ghost' size='icon' aria-label={`Delete the application of ${name}`} onClick={() => onDelete(application.id)}>
              <Trash2 className='h-4 w-4 text-destructive' />
            </Button>
          )}
          <Button variant='outline' size='sm' aria-expanded={open} aria-label={`Details of ${name}`} onClick={() => setOpen(!open)}>
            {open ? <ChevronUp className='h-4 w-4' /> : <ChevronDown className='h-4 w-4' />}
          </Button>
        </div>
      </div>

      {open && (
        <div className='space-y-3 rounded-md bg-muted/40 p-3 text-sm'>
          {detail.isLoading && <p>Loading…</p>}
          {detail.error && <p className='text-destructive'>Could not load the details. Close and open them again.</p>}
          {application.linkedinUrl && (
            <p>
              LinkedIn:{' '}
              <a href={application.linkedinUrl} target='_blank' rel='noopener noreferrer' className='underline [overflow-wrap:anywhere]'>
                {application.linkedinUrl}
              </a>
            </p>
          )}
          {application.motivation && (
            <div>
              <p className='font-medium'>Motivation</p>
              <p className='whitespace-pre-wrap [overflow-wrap:anywhere]' dir='auto'>
                {application.motivation}
              </p>
            </div>
          )}
          {application.resumeName && (
            <p>
              CV: <bdi>{application.resumeName}</bdi> ({Math.max(1, Math.round(application.resumeSize / 1024))} KB)
            </p>
          )}
          {full && (
            <p>
              Consent:{' '}
              {full.consentRecord
                ? `policy ${full.consentRecord.policyVersion}, ${new Date(full.consentRecord.consentedAt).toLocaleString()}`
                : 'no consent record found'}
            </p>
          )}
          {full && (
            <div>
              <p className='font-medium'>Notes</p>
              {full.notes.length === 0 ? (
                <p className='text-muted-foreground'>No notes yet.</p>
              ) : (
                <ul className='space-y-1'>
                  {full.notes.map((entry, i) => (
                    <li key={`${String(entry.at)}-${i}`} dir='auto' className='[overflow-wrap:anywhere]'>
                      {new Date(entry.at).toLocaleString()} · {entry.authorName ?? 'Staff'}: {entry.body}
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
                if (!note.trim()) return toast.error('Write the note first')
                void addNoteOnce(note.trim())
              }}
            >
              <Input aria-label={`Internal note on ${name}`} placeholder='Add an internal note…' value={note} onChange={(e) => setNote(e.target.value)} />
              <Button type='submit' size='sm' disabled={addNote.isPending}>
                Add note
              </Button>
            </form>
          )}
        </div>
      )}
    </Card>
  )
}

export function ApplicationsList({ items, isLoading }: ApplicationsListProps) {
  const deleteApplication = useDeleteJobApplication()
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null)

  if (isLoading) {
    return (
      <div className='space-y-2'>
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className='h-20 w-full' />
        ))}
      </div>
    )
  }

  if (items.length === 0) {
    return <EmptyState title='No applications found.' />
  }

  const pendingDelete = items.find((i) => i.id === pendingDeleteId) ?? null

  return (
    <div className='space-y-2'>
      {items.map((application) => (
        <ApplicationRow key={application.id} application={application} onDelete={setPendingDeleteId} />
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
          title={<span className='text-destructive'>Delete application</span>}
          desc={`Delete the application from ${applicantName(pendingDelete)}, with their CV, consent record and the emails about it? This cannot be undone.`}
          confirmText={
            <>
              {deleteApplication.isPending && <Loader2 className='me-2 h-4 w-4 animate-spin' />}
              {deleteApplication.isPending ? 'Deleting...' : 'Delete'}
            </>
          }
          isLoading={deleteApplication.isPending}
          destructive
        />
      )}
    </div>
  )
}
