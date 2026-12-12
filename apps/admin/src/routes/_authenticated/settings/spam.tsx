import { createFileRoute } from '@tanstack/react-router'
import { SETTINGS_PAGES } from '@/lib/page-permissions'
import { requirePermission } from '@/lib/require-permission'
import { SpamSettingsFeature } from '@/features/settings/spam'

export const Route = createFileRoute('/_authenticated/settings/spam')({
  beforeLoad: requirePermission(SETTINGS_PAGES['/settings/spam']),
  component: SpamSettingsFeature,
})
