import { PermissionEnum, SectionType } from '@repo/shared'

/** Who may open a page editor (Home, About, Contact): the same people the API lets read its content. */
export const PAGE_EDITOR_PERMISSIONS: PermissionEnum[] = [PermissionEnum.AdminPortalPagesView, PermissionEnum.AdminPortalPagesUpdate]

/** What saving a section takes; mirrors the API's `section-permissions.ts`. */
export function sectionEditPermission(type: string): PermissionEnum {
  if (type === SectionType.EstimatorConfig) return PermissionEnum.AdminPortalEstimatorUpdate
  if (type === SectionType.NotificationSettings || type === SectionType.SpamSettings) {
    return PermissionEnum.AdminPortalNotificationSettingsUpdate
  }
  return PermissionEnum.AdminPortalPagesUpdate
}

/** Page content shows on the website as soon as it is saved, so saving it also takes Publish. */
export function sectionPublishPermission(type: string): PermissionEnum | null {
  return sectionEditPermission(type) === PermissionEnum.AdminPortalPagesUpdate ? PermissionEnum.AdminPortalPagesPublish : null
}

/** The settings screens and what each takes, in menu order. */
export const SETTINGS_PAGES = {
  '/settings/seo': PermissionEnum.AdminPortalPageSeoView,
  '/settings/seo-tracking': PermissionEnum.AdminPortalPageSeoView,
  '/settings/email': PermissionEnum.AdminPortalSystemSettingsView,
  '/settings/notifications': PermissionEnum.AdminPortalNotificationSettingsView,
  '/settings/email-delivery': PermissionEnum.AdminPortalEmailDeliveryView,
  '/settings/spam': PermissionEnum.AdminPortalNotificationSettingsView,
  '/settings/system': PermissionEnum.AdminPortalSystemControl,
} as const

export const SETTINGS_PERMISSIONS: PermissionEnum[] = [...new Set(Object.values(SETTINGS_PAGES))]
