import { createFileRoute } from '@tanstack/react-router'
import { Settings } from '@/features/settings'
import { SETTINGS_PERMISSIONS } from '@/lib/page-permissions'
import { requirePermission } from '@/lib/require-permission'

export const Route = createFileRoute('/_authenticated/settings')({
  beforeLoad: requirePermission(...SETTINGS_PERMISSIONS),
  component: Settings,
})
