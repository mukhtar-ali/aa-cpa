import { endpoint, type AuditEvent, type AuditPage, type AuditQuery } from '@repo/shared'
import { api } from './api'

/** Filters the Audit Log sends; the server fills `limit`. */
export type AuditFilters = Omit<Partial<AuditQuery>, 'cursor' | 'limit'>

function clean(filters: AuditFilters): Record<string, string> {
  return Object.fromEntries(Object.entries(filters).filter(([, value]) => value !== undefined && value !== '')) as Record<string, string>
}

/** The query string `listAuditEvents` sends: exported so tests can check what each filter produces. */
export function auditParams(filters: AuditFilters, cursor?: string, limit = 50): Record<string, string | number> {
  return { ...clean(filters), ...(cursor ? { cursor } : {}), limit }
}

export async function listAuditEvents(filters: AuditFilters, cursor?: string) {
  const res = await api.get<AuditPage>(endpoint.adminAudit.list, { params: auditParams(filters, cursor) })
  return res.data
}

export async function getAuditEvent(id: string) {
  const res = await api.get<AuditEvent>(endpoint.adminAudit.getById(id))
  return res.data
}

/** The CSV of every event matching the filters. Fetched through the API client so the sign-in travels with it. */
export async function exportAuditCsv(filters: AuditFilters) {
  const res = await api.get<Blob>(endpoint.adminAudit.exportCsv, { params: clean(filters), responseType: 'blob' })
  return res.data
}
