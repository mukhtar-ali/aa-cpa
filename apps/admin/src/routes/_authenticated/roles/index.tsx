import { createFileRoute } from '@tanstack/react-router'
import { PermissionEnum } from '@repo/shared'
import { Roles } from '@/features/roles'
import { requirePermission } from '@/lib/require-permission'

export const Route = createFileRoute('/_authenticated/roles/')({
  beforeLoad: requirePermission(PermissionEnum.AdminPortalRolesView),
  component: Roles,
})
