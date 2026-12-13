import {
  endpoint,
  type BulkApplicationUpdateModel,
  type BulkResultModel,
  type JobApplicationModel,
  type JobApplicationQueryModel,
  type JobApplicationStatusModel,
  type JobFormModel,
  type JobModel,
  type JobQueryModel,
  type PaginatorModel,
} from '@repo/shared'
import { api } from './api'
import { toQueryParams } from './table-filters'

export type JobsResponse = PaginatorModel<JobModel>

export type JobApplicationsResponse = PaginatorModel<JobApplicationModel>

export async function getJobs(query: JobQueryModel) {
  const res = await api.get<JobsResponse>(endpoint.adminJobs.list, { params: toQueryParams(query) })
  return res.data
}

export async function getJobById(id: string) {
  const res = await api.get<{ job: JobModel }>(endpoint.adminJobs.getById(id))
  return res.data
}

export async function createJob(data: JobFormModel) {
  const res = await api.post<{ job: JobModel }>(endpoint.adminJobs.create, data)
  return res.data
}

export async function updateJob(id: string, data: JobFormModel) {
  const res = await api.put<{ job: JobModel }>(endpoint.adminJobs.update(id), data)
  return res.data
}

export async function reorderJobs(items: Array<{ id: string; order: number }>) {
  const res = await api.put<{ success: boolean }>(endpoint.adminJobs.reorder, { items })
  return res.data
}

export async function deleteJob(id: string) {
  const res = await api.delete(endpoint.adminJobs.delete(id))
  return res.data
}

export async function getJobApplications(query: JobApplicationQueryModel) {
  const res = await api.get<JobApplicationsResponse>(endpoint.jobApplication.list, { params: query })
  return res.data
}

export async function updateJobApplicationStatus(id: string, data: JobApplicationStatusModel) {
  const res = await api.put(`${endpoint.jobApplication.updateStatus}/${id}/status`, data)
  return res.data
}

export async function deleteJobApplication(id: string) {
  const res = await api.delete(`${endpoint.jobApplication.delete}/${id}`)
  return res.data
}

/**
 * A short-lived link to an applicant's CV. The API logs every call (cv.download audit event) before issuing it, so
 * this is the only way the admin opens a CV.
 */
export async function getJobApplicationResumeLink(id: string, disposition?: 'inline') {
  const res = await api.get<{ url: string; expiresAt: string; expiresIn: number }>(`/api/admin/applications/${encodeURIComponent(id)}/resume`, {
    params: { format: 'json', ...(disposition ? { disposition } : {}) },
  })
  return res.data
}

export type ApplicationFilters = { q?: string; jobId?: string; status?: string }

/** Applications for the admin (needs applications.view): searchable by name, email and mobile. */
export async function getAdminApplications(params: ApplicationFilters & { pageNumber: number; pageSize: number }) {
  const res = await api.get<JobApplicationsResponse>(endpoint.adminApplications.list, { params })
  return res.data
}

/** One application with its notes (and authors), assignee and consent record. */
export async function getAdminApplicationById(id: string) {
  const res = await api.get<JobApplicationModel>(endpoint.adminApplications.getById(id))
  return res.data
}

/** Status (allowed moves only) and/or assignee; needs applications.update. */
export async function updateAdminApplication(id: string, data: { status?: string; assignedToId?: string | null }) {
  const res = await api.patch(endpoint.adminApplications.update(id), data)
  return res.data
}

export async function bulkUpdateAdminApplications(data: BulkApplicationUpdateModel) {
  const res = await api.post<BulkResultModel>(endpoint.adminApplications.bulk, data)
  return res.data
}

export async function addAdminApplicationNote(id: string, body: string) {
  const res = await api.post(endpoint.adminApplications.addNote(id), { body })
  return res.data
}

export async function exportAdminApplicationsCsv(params: ApplicationFilters) {
  // Through the API client: a plain link would carry no sign-in.
  const res = await api.get<Blob>(endpoint.adminApplications.exportCsv, { params, responseType: 'blob' })
  return res.data
}
