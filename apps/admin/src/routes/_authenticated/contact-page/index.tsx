import { createFileRoute } from '@tanstack/react-router'
import { PAGE_EDITOR_PERMISSIONS } from '@/lib/page-permissions'
import { ContactPage } from '@/features/contact-page'
import { requirePermission } from '@/lib/require-permission'

export const Route = createFileRoute('/_authenticated/contact-page/')({
    beforeLoad: requirePermission(...PAGE_EDITOR_PERMISSIONS),
    component: ContactPage,
})
