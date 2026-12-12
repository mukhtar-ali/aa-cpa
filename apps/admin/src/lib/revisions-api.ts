import { endpoint, type RevisionDetailModel, type RevisionListModel, type RevisionRestoreResultModel } from '@repo/shared'
import { api } from './api'

export async function getRevisions(key: string) {
  const res = await api.get<RevisionListModel>(endpoint.adminRevisions.list(key))
  return res.data.items
}

export async function getRevision(key: string, id: string) {
  const res = await api.get<RevisionDetailModel>(endpoint.adminRevisions.getById(key, id))
  return res.data
}

export async function restoreRevision(key: string, id: string) {
  const res = await api.post<RevisionRestoreResultModel>(endpoint.adminRevisions.restore(key, id))
  return res.data
}
