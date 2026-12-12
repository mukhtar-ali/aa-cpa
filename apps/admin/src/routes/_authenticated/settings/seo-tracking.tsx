import { createFileRoute } from '@tanstack/react-router'
import { SETTINGS_PAGES } from '@/lib/page-permissions'
import { requirePermission } from '@/lib/require-permission'
import { SettingsSeoTracking } from '@/features/settings/seo-tracking'

export const Route = createFileRoute('/_authenticated/settings/seo-tracking')({
  beforeLoad: requirePermission(SETTINGS_PAGES['/settings/seo-tracking']),
  component: SettingsSeoTracking,
})
