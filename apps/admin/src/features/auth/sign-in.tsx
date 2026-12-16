import { tr } from '@/i18n/tr'
import { useSearch } from '@tanstack/react-router'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { AuthLayout } from './auth-layout'
import { UserAuthForm } from './user-auth-form'

export function SignIn() {
    const search = useSearch({ strict: false }) as { redirect?: string; expired?: string | number }
    return (
        <AuthLayout>
            <Card className='max-w-sm gap-4'>
                <CardHeader>
                    <CardTitle className="text-lg tracking-tight">{tr('Sign in')}</CardTitle>
                    <CardDescription>{tr('Enter your email and password to access the admin panel')}</CardDescription>
                </CardHeader>
                <CardContent className='flex flex-col gap-4'>
                    {search.expired && (
                        <Alert role='status'>
                            <AlertDescription>{tr('Your session has ended. Sign in again to continue where you were.')}</AlertDescription>
                        </Alert>
                    )}
                    <UserAuthForm redirectTo={search.redirect} />
                </CardContent>
            </Card>
        </AuthLayout>
    )
}
