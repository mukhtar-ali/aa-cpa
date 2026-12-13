import { createFileRoute } from '@tanstack/react-router'
import { SETTINGS_PAGES } from '@/lib/page-permissions'
import { requirePermission } from '@/lib/require-permission'
import { NotificationSettingsFeature } from '@/features/settings/notifications'

export const Route = createFileRoute('/_authenticated/settings/notifications')({
  beforeLoad: requirePermission(SETTINGS_PAGES['/settings/notifications']),
  component: NotificationSettingsFeature,
})
