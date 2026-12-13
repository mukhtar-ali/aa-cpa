import { useT } from '@/i18n/use-t'

/** Why Save or Delete is missing, or why a new item stays a draft (feature 006, Publish rule). */
export function PublishNote({ kind = 'live' }: { kind?: 'live' | 'draft' }) {
  const t = useT()
  return (
    <p role='note' className='rounded-md border bg-muted/40 p-3 text-sm' data-testid={`publish-note-${kind}`}>
      {t(kind === 'live' ? 'publish.live' : 'publish.draft')}
    </p>
  )
}
