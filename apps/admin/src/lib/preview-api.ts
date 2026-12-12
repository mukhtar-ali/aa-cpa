import { endpoint, type PreviewDraftRequest, type PreviewDraftResponse } from '@repo/shared'
import { api } from './api'

/** Stores the unsaved section content and returns a public-site link that shows it for 30 minutes. */
export async function createPreviewDraft(body: PreviewDraftRequest) {
  const res = await api.post<PreviewDraftResponse>(endpoint.adminPreviewDrafts.create, body)
  return res.data
}
