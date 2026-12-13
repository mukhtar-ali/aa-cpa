import { createFileRoute, redirect } from '@tanstack/react-router'
import { SETTINGS_PAGES } from '@/lib/page-permissions'
import { useAuthStore } from '@/stores/auth-store'

// ADM-17: General Info had no effect on the website (contact details live in Site Content > Header & footer), so the
// screen is gone; /settings opens the first remaining settings page.
export const Route = createFileRoute('/_authenticated/settings/')({
  beforeLoad: () => {
    const permissions = useAuthStore.getState().auth.user?.permissions ?? []
    const first = Object.entries(SETTINGS_PAGES).find(([, permission]) => permissions.includes(permission))?.[0]
    throw redirect({ to: first ?? '/403', replace: true })
  },
})
