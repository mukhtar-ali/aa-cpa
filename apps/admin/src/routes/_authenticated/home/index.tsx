import { createFileRoute } from '@tanstack/react-router'
import { PAGE_EDITOR_PERMISSIONS } from '@/lib/page-permissions'
import { Home } from '@/features/home'
import { requirePermission } from '@/lib/require-permission'

export const Route = createFileRoute('/_authenticated/home/')({
    beforeLoad: requirePermission(...PAGE_EDITOR_PERMISSIONS),
    component: Home,
})
