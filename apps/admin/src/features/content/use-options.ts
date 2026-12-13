import { pickText } from '@/i18n/tr'
import { useQuery } from '@tanstack/react-query'
import { unwrapList } from '@/lib/api-error'
import type { Option } from '@/components/cms/form'
import { getAdminSectors } from '@/lib/sectors-api'
import { getAdminServices } from '@/lib/services-api'

type Titled = { id: string; slug: string; title?: { ar?: string; en?: string } }

const toOptions = (data: unknown): Option[] =>
  unwrapList<Titled>(data).map((item) => ({ value: item.id, label: pickText(item.title) || item.slug }))

/** Choices for "related services / sectors" fields. */
export function useServiceOptions() {
  return useQuery({ queryKey: ['admin-services', 'options'], queryFn: () => getAdminServices({ limit: 100 }), select: toOptions }).data ?? []
}

export function useSectorOptions() {
  return useQuery({ queryKey: ['admin-sectors', 'options'], queryFn: () => getAdminSectors({ limit: 100 }), select: toOptions }).data ?? []
}

const toChoices = (data: unknown) =>
  unwrapList<Titled>(data).map((item) => ({ value: item.id, slug: item.slug, label: pickText(item.title) || item.slug }))

/** Services with their slug; `data` is `undefined` while loading and when they cannot be loaded (`isError`). */
export function useServiceChoices() {
  const { data, isError } = useQuery({ queryKey: ['admin-services', 'options'], queryFn: () => getAdminServices({ limit: 100 }), select: toChoices })
  return { data, isError }
}
