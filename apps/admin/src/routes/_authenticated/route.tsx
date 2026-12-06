import { createFileRoute, redirect } from '@tanstack/react-router'
import { useAuthStore } from '@/stores/auth-store'
import { AuthenticatedLayout } from '@/components/layout/authenticated-layout'
import { getCurrentUser } from '@/lib/auth-api'
import { userRefresher } from '@/lib/current-user'

export const Route = createFileRoute('/_authenticated')({
    beforeLoad: async () => {
        const { accessToken, user, setUser, reset } = useAuthStore.getState().auth
        if (!accessToken) {
            throw redirect({ to: '/sign-in', search: { redirect: location.href } })
        }
        if (!user) {
            try {
                const me = await getCurrentUser()
                setUser(me)
                userRefresher.markFresh()
            } catch {
                reset()
                throw redirect({ to: '/sign-in', search: { redirect: location.href } })
            }
        } else {
            // The cached user may predate a permission change (ADM-29); the guards below read the refreshed one.
            await userRefresher.refresh()
        }
    },
    component: AuthenticatedLayout,
})
