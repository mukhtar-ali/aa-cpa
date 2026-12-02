import {
  endpoint,
  type ContactAdmin,
  type ContactQueryModel,
} from '@repo/shared'
import { api } from './api'

export interface LeadsAdminListResponse {
  items: ContactAdmin[]
  total?: number
  totalCount?: number
  totalPages?: number
  meta?: {
    total: number
    page: number
    limit: number
    totalPages: number
  }
}

export async function getAdminLeads(params?: ContactQueryModel & { source?: string; status?: string; q?: string }) {
  const res = await api.get<LeadsAdminListResponse>(endpoint.adminLeads.list, { params })
  return res.data
}

export async function getAdminLeadById(id: string) {
  const res = await api.get<ContactAdmin>(endpoint.adminLeads.getById(id))
  return res.data
}

export async function updateAdminLead(id: string, data: { status?: string; assignedToId?: string | null }) {
  const res = await api.patch<ContactAdmin>(endpoint.adminLeads.update(id), data)
  return res.data
}

export async function addAdminLeadNote(id: string, body: string) {
  const res = await api.post<ContactAdmin>(endpoint.adminLeads.addNote(id), { body })
  return res.data
}

export async function exportAdminLeadsCsv(params?: { source?: string; status?: string; q?: string }) {
  // Fetched through the API client: a plain link would go to the admin's own address and carry no sign-in.
  const res = await api.get<Blob>(endpoint.adminLeads.exportCsv, { params, responseType: 'blob' })
  return res.data
}

export async function exportPdplData(email: string) {
  const res = await api.post<{ leads: unknown[]; applications: unknown[]; consentRecords: unknown[] }>(endpoint.adminPrivacy.export, { email })
  return res.data
}

export async function erasePdplData(email: string) {
  const res = await api.post<{ erasureLog?: { itemsErased?: Record<string, number> } }>(endpoint.adminPrivacy.erase, { email, confirm: true })
  return res.data
}

export async function getAdminOutbox(status?: string) {
  const res = await api.get(endpoint.adminOutbox.list, { params: status ? { status } : undefined })
  return res.data
}

export async function retryAdminOutbox(id: string) {
  const res = await api.post(endpoint.adminOutbox.retry(id))
  return res.data
}
