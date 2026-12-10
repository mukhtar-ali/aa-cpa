import type { AuditAction, AuditTargetType } from '@repo/shared'
import type { AuditFilters } from '@/lib/audit-api'

/** The select value meaning "no filter". */
export const ANY = 'any'

/** Turns the filter bar's state into the API query: a date range covers whole local days. */
export function buildAuditFilters(state: {
  actorId: string
  action: string
  targetType: string
  q: string
  fromDate: string
  toDate: string
}): AuditFilters {
  const startOfDay = (date: string) => new Date(`${date}T00:00:00`).toISOString()
  const endOfDay = (date: string) => new Date(`${date}T23:59:59.999`).toISOString()
  return {
    actorId: state.actorId !== ANY ? state.actorId : undefined,
    action: state.action !== ANY ? (state.action as AuditAction) : undefined,
    targetType: state.targetType !== ANY ? (state.targetType as AuditTargetType) : undefined,
    q: state.q || undefined,
    from: state.fromDate ? startOfDay(state.fromDate) : undefined,
    to: state.toDate ? endOfDay(state.toDate) : undefined,
  }
}
