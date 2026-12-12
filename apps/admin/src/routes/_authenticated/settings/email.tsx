import { createFileRoute } from '@tanstack/react-router'
import { SETTINGS_PAGES } from '@/lib/page-permissions'
import { requirePermission } from '@/lib/require-permission'
import { SettingsEmail } from '@/features/settings/email'

export const Route = createFileRoute('/_authenticated/settings/email')({
  beforeLoad: requirePermission(SETTINGS_PAGES['/settings/email']),
  component: SettingsEmail,
})
