import { createFileRoute } from '@tanstack/react-router'
import { PAGE_EDITOR_PERMISSIONS } from '@/lib/page-permissions'
import { AboutPage } from '@/features/about-page'
import { requirePermission } from '@/lib/require-permission'

export const Route = createFileRoute('/_authenticated/about-page/')({
    beforeLoad: requirePermission(...PAGE_EDITOR_PERMISSIONS),
    component: AboutPage,
})
