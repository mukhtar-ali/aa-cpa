import {
  endpoint,
  type MediaAltUpdateModel,
  type MediaAltUpdateResultModel,
  type MediaPageModel,
} from '@repo/shared'
import { api } from './api'

export async function getMedia(params: { q?: string; unused?: boolean; cursor?: string }) {
  const res = await api.get<MediaPageModel>(endpoint.adminMedia.list, {
    params: { q: params.q || undefined, unused: params.unused ? 'true' : undefined, cursor: params.cursor },
  })
  return res.data
}

export async function updateMediaAlt(id: string, data: MediaAltUpdateModel) {
  const res = await api.patch<MediaAltUpdateResultModel>(endpoint.adminMedia.update(id), data)
  return res.data
}

export async function deleteMedia(id: string) {
  await api.delete(endpoint.adminMedia.delete(id))
}
