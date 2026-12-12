import { createFileRoute } from '@tanstack/react-router'
import { SETTINGS_PAGES } from '@/lib/page-permissions'
import { requirePermission } from '@/lib/require-permission'
import { SettingsSeo } from '@/features/settings/seo'

export const Route = createFileRoute('/_authenticated/settings/seo')({
  beforeLoad: requirePermission(SETTINGS_PAGES['/settings/seo']),
  component: SettingsSeo,
})
