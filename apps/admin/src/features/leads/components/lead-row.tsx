import { formatDateTime, formatNumber } from '@/i18n/format'
import { getLanguage } from '@/i18n/current'
import { pickText, tr, trAny } from '@/i18n/tr'
import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ChevronDown, ChevronUp, Mail, MessageCircle } from 'lucide-react'
import { toast } from 'sonner'
import { PermissionEnum, type FollowUpTemplatesModel, type LeadAdmin, type LeadFollowUpChannel, type LeadStatus } from '@repo/shared'
import { AssigneeSelect } from '@/components/assignee-select'
import { useHasPermission } from '@/hooks/use-has-permission'
import { useSingleFlight } from '@/hooks/use-single-flight'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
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
import { apiErrorMessage } from '@/lib/api-error'
import { addAdminLeadNote, getAdminLeadActivity, getAdminLeadById, logAdminLeadFollowUp, updateAdminLead } from '@/lib/leads-api'
import { mailtoUrl, whatsappUrl } from '../lib/follow-up'
import { LeadTimeline } from './lead-timeline'

export const LEAD_STATUSES: LeadStatus[] = ['new', 'contacted', 'qualified', 'closed', 'spam']

/** What each way of sending an inquiry from the website is called here. */
export const SOURCE_LABELS: Record<string, string> = {
  quote: tr('Quote request'),
  contact: tr('Contact form'),
  estimator: tr('Fee estimator'),
  service_page: tr('Service page'),
}

type Props = {
  lead: LeadAdmin
  templates: FollowUpTemplatesModel
  selected?: boolean
  /** Given only to users who may change leads. */
  onSelect?: (selected: boolean) => void
  selectDisabled?: boolean
}

export function LeadRow({ lead, templates, selected, onSelect, selectDisabled }: Props) {
  const queryClient = useQueryClient()
  const service = pickText(lead.service?.title)
  const [open, setOpen] = useState(false)
  const [note, setNote] = useState('')
  // The consent record comes with the single lead.
  const detail = useQuery({ queryKey: ['admin-lead', lead.id], queryFn: () => getAdminLeadById(lead.id), enabled: open })
  const history = useQuery({ queryKey: ['admin-lead-activity', lead.id], queryFn: () => getAdminLeadActivity(lead.id), enabled: open })
  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ['admin-leads'] })
    void queryClient.invalidateQueries({ queryKey: ['admin-lead', lead.id] })
    void queryClient.invalidateQueries({ queryKey: ['admin-lead-activity', lead.id] })
    void queryClient.invalidateQueries({ queryKey: ['dashboard'] })
  }

  const canUpdate = useHasPermission(PermissionEnum.AdminPortalLeadsUpdate)
  const assign = useMutation({
    mutationFn: (assignedToId: string | null) => updateAdminLead(lead.id, { assignedToId }),
    onSuccess: () => {
      refresh()
      toast.success(tr('Assignment saved'))
    },
    onError: (err: unknown) => toast.error(apiErrorMessage(err, tr('Could not save the assignment'))),
  })

  const status = useMutation({
    mutationFn: (next: LeadStatus) => updateAdminLead(lead.id, { status: next }),
    onSuccess: () => {
      refresh()
      toast.success(tr('Status updated'))
    },
    onError: (err: unknown) => toast.error(apiErrorMessage(err, tr('Could not update the status'))),
  })
  const addNote = useMutation({
    mutationFn: (body: string) => addAdminLeadNote(lead.id, body),
    onSuccess: () => {
      refresh()
      setNote('')
      toast.success(tr('Note added'))
    },
    onError: (err: unknown) => toast.error(apiErrorMessage(err, tr('Could not add the note'))),
  })
  // A double-click used to add the same note twice (ADM-30); the mutation reports its own errors.
  const addNoteOnce = useSingleFlight(async (body: string) => {
    await addNote.mutateAsync(body).catch(() => undefined)
  })

  // The link itself opens WhatsApp or the email program: opening it after the request would be blocked as a popup.
  const followUp = useMutation({
    mutationFn: (channel: LeadFollowUpChannel) => logAdminLeadFollowUp(lead.id, channel),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['admin-lead-activity', lead.id] }),
    onError: (err: unknown) => toast.error(apiErrorMessage(err, tr('Could not add the follow-up to the history'))),
  })
  const whatsapp = canUpdate ? whatsappUrl(lead, templates) : null
  const email = canUpdate ? mailtoUrl(lead, templates) : null

  return (
    <li className='flex flex-col gap-3 p-4 [overflow-wrap:anywhere]' data-testid={`lead-row-${lead.id}`}>
      <div className='flex flex-wrap items-start justify-between gap-3'>
        {onSelect && (
          <Checkbox className='mt-1' disabled={selectDisabled} checked={selected} onCheckedChange={(checked) => onSelect(checked === true)} aria-label={tr('Select {fullName}', { fullName: lead.fullName })} />
        )}
        <div className='min-w-0 flex-1 basis-60'>
          <p className='font-semibold' dir='auto'>
            {lead.fullName}
            {lead.company ? ` · ${lead.company}` : ''}
          </p>
          <p className='text-xs text-muted-foreground'>
            <bdi>{lead.email}</bdi> · <bdi dir='ltr'>{lead.mobile}</bdi> · {SOURCE_LABELS[lead.source] ?? lead.source} · {lead.language} ·{' '}
            {formatDateTime(lead.createdAt, getLanguage())}
          </p>
        </div>
        <div className='flex flex-wrap items-center gap-2'>
          <Badge variant={lead.status === 'new' ? 'default' : 'secondary'}>{trAny(lead.status)}</Badge>
          {canUpdate && (
            <Select
              value={lead.status}
              disabled={status.isPending}
              onValueChange={(next) => status.mutate(next as LeadStatus)}
            >
              <SelectTrigger
                size='sm'
                aria-label={tr('Status of {fullName}', { fullName: lead.fullName })}
                data-testid={`lead-status-select-${lead.id}`}
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  {LEAD_STATUSES.map((value) => (
                    <SelectItem key={value} value={value}>
                      {trAny(value)}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          )}
          {/* Who handles this enquiry (FR-041, ADM-10). */}
          <AssigneeSelect
            area='leads'
            label={tr('Assignee of {fullName}', { fullName: lead.fullName })}
            value={lead.assignedToId}
            currentName={lead.assignedTo?.username}
            disabled={!canUpdate || assign.isPending}
            onChange={(assignedToId) => assign.mutate(assignedToId)}
          />
          <Button variant='outline' size='sm' aria-expanded={open} aria-label={tr('Details of {fullName}', { fullName: lead.fullName })} onClick={() => setOpen(!open)}>
            {open ? <ChevronUp className='size-4' /> : <ChevronDown className='size-4' />}
          </Button>
        </div>
      </div>
      {service && (
        <p className='text-sm'>
          {tr('Service:')}{' '}<bdi className='font-medium'>{service}</bdi>
        </p>
      )}
      {lead.message && (
        <p className='whitespace-pre-wrap text-sm' dir='auto'>
          {lead.message}
        </p>
      )}
      {(whatsapp || email) && (
        <div className='flex flex-wrap gap-2'>
          {whatsapp && (
            <Button asChild variant='outline' size='sm'>
              <a href={whatsapp} target='_blank' rel='noopener noreferrer' aria-label={tr('WhatsApp {fullName}', { fullName: lead.fullName })} onClick={() => followUp.mutate('whatsapp')}>
                <MessageCircle className='size-4' />{' '}{tr('WhatsApp')}
              </a>
            </Button>
          )}
          {email && (
            <Button asChild variant='outline' size='sm'>
              <a href={email} aria-label={tr('Email {fullName}', { fullName: lead.fullName })} onClick={() => followUp.mutate('email')}>
                <Mail className='size-4' />{' '}{tr('Email')}
              </a>
            </Button>
          )}
        </div>
      )}
      {open && (
        <div className='flex flex-col gap-3 rounded-md bg-muted/40 p-3 text-sm'>
          {lead.estimatedRange && (
            <p>
              {tr('Estimate: {value} to {value2} {currency}', { value: formatNumber(lead.estimatedRange.min, getLanguage()), value2: formatNumber(lead.estimatedRange.max, getLanguage()), currency: lead.estimatedRange.currency })}
            </p>
          )}
          {lead.estimatorAnswers && (
            <p>
              {tr('Answers:')}{' '}
              {Object.entries(lead.estimatorAnswers)
                .map(([key, value]) => `${key}: ${String(value)}`)
                .join(', ')}
            </p>
          )}
          {lead.landingPath && <p>{tr('Sent from: {landingPath}', { landingPath: lead.landingPath })}</p>}
          {detail.isLoading && <p>{tr('Loading…')}</p>}
          {detail.data?.consentRecord && (
            <p>
              {tr('Consent: policy {policyVersion}, {value}', { policyVersion: detail.data.consentRecord.policyVersion, value: formatDateTime(detail.data.consentRecord.consentedAt, getLanguage()) })}
            </p>
          )}
          {history.error ? (
            <p className='text-destructive'>{apiErrorMessage(history.error, tr('Could not load the history'))}</p>
          ) : (
            history.data && <LeadTimeline entries={history.data} />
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
              <Input aria-label={tr('Internal note')} placeholder={tr('Add an internal note…')} data-testid={`lead-note-input-${lead.id}`} value={note} onChange={(e) => setNote(e.target.value)} />
              <Button type='submit' size='sm' disabled={addNote.isPending} data-testid={`lead-note-submit-${lead.id}`}>
                {tr('Add note')}
              </Button>
            </form>
          )}
        </div>
      )}
    </li>
  )
}
