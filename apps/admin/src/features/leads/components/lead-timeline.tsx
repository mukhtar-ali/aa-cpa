import type { LeadActivityModel } from '@repo/shared'

function sentence(entry: LeadActivityModel) {
  switch (entry.type) {
    case 'status':
      return `Status changed from ${entry.from} to ${entry.to}`
    case 'assignment':
      if (!entry.to) return `Unassigned from ${entry.fromName}`
      return entry.from ? `Reassigned from ${entry.fromName} to ${entry.toName}` : `Assigned to ${entry.toName}`
    case 'follow_up':
      return `Follow-up started by ${entry.to === 'whatsapp' ? 'WhatsApp' : 'email'}`
    default:
      return `Note: ${entry.body}`
  }
}

/** A lead's history, newest first: status and assignee changes, notes and follow-ups, with who and when. */
export function LeadTimeline({ entries }: { entries: LeadActivityModel[] }) {
  if (entries.length === 0) return <p className='text-muted-foreground'>No history yet.</p>
  return (
    <ol className='space-y-1' aria-label='History'>
      {entries.map((entry) => (
        <li key={entry.id} dir='auto'>
          {new Date(entry.at).toLocaleString()} · {entry.actorName}: {sentence(entry)}
        </li>
      ))}
    </ol>
  )
}
