import { createFileRoute } from '@tanstack/react-router'
import { PermissionEnum } from '@repo/shared'
import { requirePermission } from '@/lib/require-permission'
import { MediaLibrary } from '@/features/media'

export const Route = createFileRoute('/_authenticated/media/')({
    beforeLoad: requirePermission(PermissionEnum.AdminPortalMediaView),
    component: MediaLibrary,
})
