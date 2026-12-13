import { tr } from '@/i18n/tr'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { apiErrorMessage } from '@/lib/api-error'
import { loadOrDefaultIfMissing } from '@/lib/load-or-default'
import { getDefaultGlobalSeoSettings, type GlobalSeoSettingsModel } from '@repo/shared'
import { getGlobalSeo, updateGlobalSeo } from '@/lib/site-settings-api'

export function useGlobalSeo() {
  return useQuery<GlobalSeoSettingsModel>({
    queryKey: ['site-settings', 'seo-global'],
    queryFn: () => loadOrDefaultIfMissing(getGlobalSeo, getDefaultGlobalSeoSettings),
  })
}

export function useUpdateGlobalSeo() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (data: GlobalSeoSettingsModel) => updateGlobalSeo(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['site-settings', 'seo-global'] })
      toast.success(tr('SEO & tracking settings updated successfully'))
    },
    onError: (error) => {
      toast.error(apiErrorMessage(error, tr('Failed to update SEO & tracking settings')))
    },
  })
}
