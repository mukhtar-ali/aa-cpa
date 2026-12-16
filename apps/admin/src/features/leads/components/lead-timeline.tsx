import { formatDateTime } from '@/i18n/format'
import { getLanguage } from '@/i18n/current'
import { tr } from '@/i18n/tr'
import type { LeadActivityModel } from '@repo/shared'

function sentence(entry: LeadActivityModel) {
  switch (entry.type) {
    case 'status':
      return tr('Status changed from {from} to {to}', { from: entry.from, to: entry.to })
    case 'assignment':
      if (!entry.to) return tr('Unassigned from {fromName}', { fromName: entry.fromName })
      return entry.from ? tr('Reassigned from {fromName} to {toName}', { fromName: entry.fromName, toName: entry.toName }) : tr('Assigned to {toName}', { toName: entry.toName })
    case 'follow_up':
      return entry.to === 'whatsapp' ? tr('Follow-up started by WhatsApp') : tr('Follow-up started by email')
    default:
      return tr('Note: {body}', { body: entry.body })
  }
}

/** A lead's history, newest first: status and assignee changes, notes and follow-ups, with who and when. */
export function LeadTimeline({ entries }: { entries: LeadActivityModel[] }) {
  if (entries.length === 0) return <p className='text-muted-foreground'>{tr('No history yet.')}</p>
  return (
    <ol className='flex flex-col gap-1' aria-label={tr('History')}>
      {entries.map((entry) => (
        <li key={entry.id} dir='auto'>
          {formatDateTime(entry.at, getLanguage())} · {entry.actorName}: {sentence(entry)}
        </li>
      ))}
    </ol>
  )
}
