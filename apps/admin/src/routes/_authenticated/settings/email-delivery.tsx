import { createFileRoute } from '@tanstack/react-router'
import { PermissionEnum } from '@repo/shared'
import { EmailDeliveryFeature } from '@/features/settings/email-delivery'
import { requirePermission } from '@/lib/require-permission'

export const Route = createFileRoute('/_authenticated/settings/email-delivery')({
  beforeLoad: requirePermission(PermissionEnum.AdminPortalSettingsNotifications),
  component: EmailDeliveryFeature,
})
