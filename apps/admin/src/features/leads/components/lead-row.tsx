import { formatDateTime, formatNumber } from '@/i18n/format'
import { getLanguage } from '@/i18n/current'
import { pickText, tr, trAny } from '@/i18n/tr'
import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Eye, Mail, MessageCircle } from 'lucide-react'
import { toast } from 'sonner'
import { PermissionEnum, type FollowUpTemplatesModel, type LeadAdmin, type LeadFollowUpChannel, type LeadStatus } from '@repo/shared'
import { AssigneeSelect } from '@/components/assignee-select'
import { DetailSheet } from '@/components/detail-sheet'
import { RowAction } from '@/components/row-action'
import { useHasPermission } from '@/hooks/use-has-permission'
import { useSingleFlight } from '@/hooks/use-single-flight'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { TableCell, TableRow } from '@/components/ui/table'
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

/** One inquiry in the list: who, what, status and assignee. Everything else is in the side panel. */
export function LeadRow({ lead, templates, selected, onSelect, selectDisabled }: Props) {
  const refresh = useRefreshLead(lead.id)
  const service = pickText(lead.service?.title)
  const [open, setOpen] = useState(false)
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
  const contact = useContactLinks(lead, templates)
  const name = lead.fullName
  const received = `${SOURCE_LABELS[lead.source] ?? lead.source} · ${lead.language} · ${formatDateTime(lead.createdAt, getLanguage())}`

  return (
    <TableRow data-testid={`lead-row-${lead.id}`} data-state={selected ? 'selected' : undefined} className='align-top'>
      {onSelect && (
        <TableCell>
          <Checkbox disabled={selectDisabled} checked={selected} onCheckedChange={(checked) => onSelect(checked === true)} aria-label={tr('Select {fullName}', { fullName: name })} />
        </TableCell>
      )}
      <TableCell className='whitespace-normal'>
        <div className='w-44 [overflow-wrap:anywhere]'>
          <p className='font-medium'>
            <bdi>
              {name}
              {lead.company ? ` · ${lead.company}` : ''}
            </bdi>
          </p>
          <p className='text-xs text-muted-foreground'>
            <bdi>{lead.email}</bdi>
          </p>
          <p className='text-xs text-muted-foreground'>
            <bdi dir='ltr'>{lead.mobile}</bdi>
          </p>
        </div>
      </TableCell>
      <TableCell className='w-full whitespace-normal [overflow-wrap:anywhere]'>
        <div className='min-w-56'>
          {lead.message && (
            <p className='line-clamp-2'>
              <bdi>{lead.message}</bdi>
            </p>
          )}
          {service && (
            <p className='text-xs'>
              {tr('Service:')}{' '}<bdi className='font-medium'>{service}</bdi>
            </p>
          )}
          <p className='text-xs text-muted-foreground'>{received}</p>
        </div>
      </TableCell>
      <TableCell>
        {canUpdate ? (
          <Select value={lead.status} disabled={status.isPending} onValueChange={(next) => status.mutate(next as LeadStatus)}>
            <SelectTrigger size='sm' aria-label={tr('Status of {fullName}', { fullName: name })} data-testid={`lead-status-select-${lead.id}`}>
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
        ) : (
          <Badge variant={lead.status === 'new' ? 'default' : 'secondary'}>{trAny(lead.status)}</Badge>
        )}
      </TableCell>
      <TableCell>
        {/* Who handles this enquiry (FR-041, ADM-10). */}
        <AssigneeSelect
          area='leads'
          label={tr('Assignee of {fullName}', { fullName: name })}
          value={lead.assignedToId}
          currentName={lead.assignedTo?.username}
          disabled={!canUpdate || assign.isPending}
          onChange={(assignedToId) => assign.mutate(assignedToId)}
        />
      </TableCell>
      <TableCell>
        <div className='flex justify-end gap-1'>
          {contact.whatsapp && (
            <Button asChild variant='ghost' size='icon'>
              <a href={contact.whatsapp} target='_blank' rel='noopener noreferrer' aria-label={tr('WhatsApp {fullName}', { fullName: name })} title={tr('WhatsApp')} onClick={() => contact.log('whatsapp')}>
                <MessageCircle className='size-4' />
              </a>
            </Button>
          )}
          {contact.email && (
            <Button asChild variant='ghost' size='icon'>
              <a href={contact.email} aria-label={tr('Email {fullName}', { fullName: name })} title={tr('Email')} onClick={() => contact.log('email')}>
                <Mail className='size-4' />
              </a>
            </Button>
          )}
          <RowAction icon={Eye} label={tr('Details of {fullName}', { fullName: name })} aria-expanded={open} onClick={() => setOpen(true)} />
        </div>
        <DetailSheet open={open} onOpenChange={setOpen} title={lead.company ? `${name} · ${lead.company}` : name} description={received}>
          <LeadDetails lead={lead} service={service} contact={contact} canUpdate={canUpdate} />
        </DetailSheet>
      </TableCell>
    </TableRow>
  )
}

/** After any change to a lead: the list, the lead, its history and the dashboard counts. */
function useRefreshLead(id: string) {
  const queryClient = useQueryClient()
  return () => {
    void queryClient.invalidateQueries({ queryKey: ['admin-leads'] })
    void queryClient.invalidateQueries({ queryKey: ['admin-lead', id] })
    void queryClient.invalidateQueries({ queryKey: ['admin-lead-activity', id] })
    void queryClient.invalidateQueries({ queryKey: ['dashboard'] })
  }
}

// The link itself opens WhatsApp or the email program: opening it after the request would be blocked as a popup.
function useContactLinks(lead: LeadAdmin, templates: FollowUpTemplatesModel) {
  const queryClient = useQueryClient()
  const canUpdate = useHasPermission(PermissionEnum.AdminPortalLeadsUpdate)
  const followUp = useMutation({
    mutationFn: (channel: LeadFollowUpChannel) => logAdminLeadFollowUp(lead.id, channel),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['admin-lead-activity', lead.id] }),
    onError: (err: unknown) => toast.error(apiErrorMessage(err, tr('Could not add the follow-up to the history'))),
  })
  return {
    whatsapp: canUpdate ? whatsappUrl(lead, templates) : null,
    email: canUpdate ? mailtoUrl(lead, templates) : null,
    log: (channel: LeadFollowUpChannel) => followUp.mutate(channel),
  }
}

/** Mounted only while the panel is open, so its requests are made only then. */
function LeadDetails({ lead, service, contact, canUpdate }: { lead: LeadAdmin; service: string; contact: ReturnType<typeof useContactLinks>; canUpdate: boolean }) {
  const refresh = useRefreshLead(lead.id)
  const [note, setNote] = useState('')
  // The consent record comes with the single lead.
  const detail = useQuery({ queryKey: ['admin-lead', lead.id], queryFn: () => getAdminLeadById(lead.id) })
  const history = useQuery({ queryKey: ['admin-lead-activity', lead.id], queryFn: () => getAdminLeadActivity(lead.id) })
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

  return (
    <>
      <p>
        <bdi>{lead.email}</bdi> · <bdi dir='ltr'>{lead.mobile}</bdi>
      </p>
      {service && (
        <p>
          {tr('Service:')}{' '}<bdi className='font-medium'>{service}</bdi>
        </p>
      )}
      {lead.message && (
        <p className='whitespace-pre-wrap' dir='auto'>
          {lead.message}
        </p>
      )}
      {(contact.whatsapp || contact.email) && (
        <div className='flex flex-wrap gap-2'>
          {contact.whatsapp && (
            <Button asChild variant='outline' size='sm'>
              <a href={contact.whatsapp} target='_blank' rel='noopener noreferrer' aria-label={tr('WhatsApp {fullName}', { fullName: lead.fullName })} onClick={() => contact.log('whatsapp')}>
                <MessageCircle className='size-4' />{' '}{tr('WhatsApp')}
              </a>
            </Button>
          )}
          {contact.email && (
            <Button asChild variant='outline' size='sm'>
              <a href={contact.email} aria-label={tr('Email {fullName}', { fullName: lead.fullName })} onClick={() => contact.log('email')}>
                <Mail className='size-4' />{' '}{tr('Email')}
              </a>
            </Button>
          )}
        </div>
      )}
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
    </>
  )
}
