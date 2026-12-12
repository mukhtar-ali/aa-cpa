import { PermissionEnum } from '@repo/shared'

/** Who may open a page editor (Home, About, Contact): the same people the API lets read its content. */
export const PAGE_EDITOR_PERMISSIONS: PermissionEnum[] = [
  PermissionEnum.AdminPortalSiteContentView,
  PermissionEnum.AdminPortalSiteContentUpdate,
  PermissionEnum.AdminPortalManageContent,
]
