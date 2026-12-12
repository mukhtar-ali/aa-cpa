import { PermissionEnum } from '@repo/shared'
import { useHasPermission } from '@/hooks/use-has-permission'
import { PreviewButton } from './preview-button'

/**
 * Preview in a table row (FR-042, ADM-15): opens the public page, drafts included. Shown only to users the API will
 * issue a preview token to.
 */
export function RowPreview({ kind, slug }: { kind: 'article' | 'job'; slug?: string | null }) {
  // Mirrors who the API issues a preview token to: whoever may edit that kind of content.
  const canPreview = useHasPermission(kind === 'article' ? PermissionEnum.AdminPortalNewsUpdate : PermissionEnum.AdminPortalCareersUpdate)
  if (!canPreview || !slug) return null
  return <PreviewButton kind={kind} slug={slug} />
}
