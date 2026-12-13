import { createFileRoute } from '@tanstack/react-router'
import { PermissionEnum } from '@repo/shared'
import { requirePermission } from '@/lib/require-permission'
import { AuditLog } from '@/features/audit'

export const Route = createFileRoute('/_authenticated/audit/')({
    beforeLoad: requirePermission(PermissionEnum.AdminPortalAuditView),
    component: AuditLog,
})
