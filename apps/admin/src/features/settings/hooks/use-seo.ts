import { tr } from '@/i18n/tr'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { apiErrorMessage } from '@/lib/api-error'
import { getDefaultSeoContent, type SeoContentModel } from '@repo/shared'
import { getSeo, updateSeo } from '@/lib/seo-api'
import { loadOrDefaultIfMissing } from '@/lib/load-or-default'

export function useSeo(pageKey: string) {
  return useQuery({
    queryKey: ['site-settings', 'seo', pageKey],
    queryFn: async () => {
      // Defaults only when this page has no SEO saved yet; a failed load must surface as an error.
      const result = await loadOrDefaultIfMissing(() => getSeo(pageKey), () => null)
      return result?.content ?? getDefaultSeoContent()
    },
    enabled: !!pageKey,
  })
}

export function useUpdateSeo(pageKey: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (content: SeoContentModel) => updateSeo(pageKey, content),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['site-settings', 'seo', pageKey] })
      toast.success(tr('SEO settings updated successfully'))
    },
    onError: (error) => {
      toast.error(apiErrorMessage(error, tr('Failed to update SEO settings')))
    },
  })
}
