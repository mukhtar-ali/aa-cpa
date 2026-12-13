import { tr } from '@/i18n/tr'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { formResolver } from '@/lib/form-resolver'
import { Link, useNavigate } from '@tanstack/react-router'
import { Loader2, LogIn, AlertCircle } from 'lucide-react'
import { toast } from 'sonner'
import { LoginSchema, type LoginModel } from '@repo/shared'
import { useAuthStore } from '@/stores/auth-store'
import { login } from '@/lib/auth-api'
import { adoptLanguage } from '@/i18n/current'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { PasswordInput } from '@/components/password-input'

interface UserAuthFormProps extends React.HTMLAttributes<HTMLFormElement> {
    redirectTo?: string
}

export function UserAuthForm({ className, redirectTo, ...props }: UserAuthFormProps) {
    const [isLoading, setIsLoading] = useState(false)
    const [error, setError] = useState<string | null>(null)
    const { auth } = useAuthStore()
    const navigate = useNavigate()

    const form = useForm<LoginModel>({
        resolver: formResolver(LoginSchema),
        defaultValues: { email: '', password: '' },
    })

    async function onSubmit(data: LoginModel) {
        setIsLoading(true)
        setError(null)
        try {
            auth.setIsLoading(true)
            const response = await login({ email: data.email, password: data.password })
            auth.setUser(response.user)
            auth.setAccessToken(response.token)
            toast.success(tr('Welcome back, {fullName}!', { fullName: response.user.fullName }))
            let targetPath = redirectTo || '/'
            try {
                const url = new URL(targetPath)
                targetPath = url.pathname + url.search + url.hash
            } catch { /* relative path */ }
            // Only a path inside this app: `//host` or `\\host` would leave it.
            if (!/^\/(?![/\\])/.test(targetPath)) targetPath = '/'
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            // The profile's language differs from this browser's: open the page fresh so every label follows it.
            if (adoptLanguage(response.user.adminLanguage)) {
                window.location.replace(String(targetPath))
                return
            }
            await navigate({ to: targetPath as string, replace: true })
        } catch (err) {
            const error = err as { response?: { data?: { message?: string } }; message?: string }
            const msg = error?.response?.data?.message ?? error?.message ?? tr('Login failed. Please try again.')
            setError(msg)
            toast.error(msg)
            form.resetField('password')
        } finally {
            setIsLoading(false)
            auth.setIsLoading(false)
        }
    }

    return (
        <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className={cn('grid gap-3', className)} {...props}>
                <FormField
                    control={form.control}
                    name="email"
                    render={({ field }) => (
                        <FormItem>
                            <FormLabel>{tr('Email')}</FormLabel>
                            <FormControl>
                                <Input placeholder={tr('admin@example.com')} type="email" {...field} />
                            </FormControl>
                            <FormMessage />
                        </FormItem>
                    )}
                />
                <FormField
                    control={form.control}
                    name="password"
                    render={({ field }) => (
                        <FormItem>
                            {/* ADM-13: the reset flow existed but nothing on sign-in led to it. */}
                            <div className="flex items-center justify-between">
                                <FormLabel>{tr('Password')}</FormLabel>
                                <Link to="/forgot-password" className="text-sm font-medium text-muted-foreground underline-offset-4 hover:text-primary hover:underline">
                                    {tr('Forgot password?')}
                                </Link>
                            </div>
                            <FormControl>
                                <PasswordInput placeholder="••••••••" {...field} />
                            </FormControl>
                            <FormMessage />
                        </FormItem>
                    )}
                />
                {error && (
                    <div className="flex items-center gap-2 rounded-md border border-destructive/50 bg-destructive/10 p-3 text-sm text-destructive">
                        <AlertCircle className="h-4 w-4" />
                        <span>{error}</span>
                    </div>
                )}
                <Button className="mt-2" disabled={isLoading}>
                    {isLoading ? <Loader2 className="animate-spin" /> : <LogIn />}
                    {tr('Sign in')}
                </Button>
            </form>
        </Form>
    )
}
