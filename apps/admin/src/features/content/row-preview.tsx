import { PermissionEnum } from '@repo/shared'
import { useHasPermission } from '@/hooks/use-has-permission'
import { PreviewButton } from './preview-button'

/**
 * Preview in a table row (FR-042, ADM-15): opens the public page, drafts included. Shown only to users the API will
 * issue a preview token to (manage_content).
 */
export function RowPreview({ kind, slug }: { kind: 'article' | 'job'; slug?: string | null }) {
  const canPreview = useHasPermission(PermissionEnum.AdminPortalManageContent)
  if (!canPreview || !slug) return null
  return <PreviewButton kind={kind} slug={slug} />
}
