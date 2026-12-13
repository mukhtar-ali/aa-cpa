import { createFileRoute, redirect } from '@tanstack/react-router'
import { useAuthStore } from '@/stores/auth-store'
import { SignIn } from '@/features/auth/sign-in'
import { signInSearchSchema } from '@/lib/session-expiry'

export const Route = createFileRoute('/(auth)/sign-in')({
    beforeLoad: () => {
        const { accessToken } = useAuthStore.getState().auth
        if (accessToken) throw redirect({ to: '/' })
    },
    component: SignIn,
    validateSearch: signInSearchSchema,
})
