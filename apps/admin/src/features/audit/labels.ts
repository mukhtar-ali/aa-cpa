import type { AuditEvent } from '@repo/shared'
import type { useT } from '@/i18n/use-t'

type T = ReturnType<typeof useT>

/** Who did it: the stored name, or "System" / "Not signed in" (failed sign-ins keep the attempted email as the item). */
export function actorLabel(event: Pick<AuditEvent, 'actorKind' | 'actorName' | 'action'>, t: T): string {
  if (event.actorKind === 'system') return t('audit.detail.system')
  if (event.actorKind === 'anonymous') return t('audit.detail.anonymous')
  return event.actorName
}

/** The table's one-line summary: the number of fields changed, else nothing. */
export function summaryLabel(event: Pick<AuditEvent, 'changes'>, t: T): string {
  const count = Object.keys(event.changes ?? {}).length
  return count > 0 ? t('audit.summary.fields', { count }) : ''
}

/** A from/to value as readable text: objects and lists as compact JSON, nothing as a dash. */
export function displayValue(value: unknown, none: string): string {
  if (value === null || value === undefined || value === '') return none
  if (typeof value === 'string') return value
  if (typeof value === 'number' || typeof value === 'boolean') return String(value)
  return JSON.stringify(value)
}
