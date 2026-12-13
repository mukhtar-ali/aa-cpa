import { createFileRoute } from '@tanstack/react-router'
import { SystemSettingsFeature } from '@/features/settings/system'
import { SETTINGS_PAGES } from '@/lib/page-permissions'
import { requirePermission } from '@/lib/require-permission'

export const Route = createFileRoute('/_authenticated/settings/system')({
  beforeLoad: requirePermission(SETTINGS_PAGES['/settings/system']),
  component: SystemSettingsFeature,
})
