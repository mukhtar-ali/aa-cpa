import { tr } from '@/i18n/tr'
import logoOnLight from '@/assets/brand/logo-en-on-light.svg'
import logoOnDark from '@/assets/brand/logo-en-on-dark.svg'

type AuthLayoutProps = {
    children: React.ReactNode
}

export function AuthLayout({ children }: AuthLayoutProps) {
    return (
        <div className="container grid h-svh max-w-none items-center justify-center">
            <div className="mx-auto flex w-full flex-col justify-center space-y-2 py-8 sm:p-8">
                <div className="mb-4 flex flex-col items-center justify-center gap-2 text-center">
                    <h1>
                        <img
                            src={logoOnLight}
                            alt={tr('Abdulrahman AlShubayshiri Professional Consulting')}
                            width={273}
                            height={60}
                            className="dark:hidden"
                        />
                        <img
                            src={logoOnDark}
                            alt=""
                            aria-hidden="true"
                            width={273}
                            height={60}
                            className="hidden dark:block"
                        />
                    </h1>
                    <p className="text-sm text-muted-foreground">{tr('Content management')}</p>
                </div>
                {children}
            </div>
        </div>
    )
}
