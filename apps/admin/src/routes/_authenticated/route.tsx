import { createFileRoute, redirect } from '@tanstack/react-router'
import { useAuthStore } from '@/stores/auth-store'
import { AuthenticatedLayout } from '@/components/layout/authenticated-layout'
import { GeneralError } from '@/features/errors/general-error'
import { getCurrentUser } from '@/lib/auth-api'
import { userRefresher } from '@/lib/current-user'
import { isSessionRejected } from '@/lib/session-rejected'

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
            } catch (error) {
                // Anything else (a busy or unreachable API) shows the error screen and keeps the session.
                if (!isSessionRejected(error)) throw error
                reset()
                throw redirect({ to: '/sign-in', search: { redirect: location.href } })
            }
        } else {
            // The cached user may predate a permission change (ADM-29); the guards below read the refreshed one.
            await userRefresher.refresh()
        }
    },
    component: AuthenticatedLayout,
    errorComponent: () => <GeneralError />,
})
