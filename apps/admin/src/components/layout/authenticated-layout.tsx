import { useEffect } from 'react'
import { Outlet } from '@tanstack/react-router'
import { UnsavedChangesGuard } from '@/components/unsaved-changes-guard'
import { SessionExpiredDialog } from '@/components/session-expired-dialog'
import { cn } from '@/lib/utils'
import { userRefresher } from '@/lib/current-user'
import { LayoutProvider } from '@/context/layout-provider'
import { SearchProvider } from '@/context/search-provider'
import { SidebarInset, SidebarProvider } from '@/components/ui/sidebar'
import { AppSidebar } from '@/components/layout/app-sidebar'
import { SkipToMain } from '@/components/skip-to-main'

function getSidebarDefault() {
    if (typeof document === 'undefined') return true
    const cookie = document.cookie
        .split('; ')
        .find((r) => r.startsWith('sidebar_state='))
    return cookie ? cookie.split('=')[1] !== 'false' : true
}

export function AuthenticatedLayout({ children }: { children?: React.ReactNode }) {
    const defaultOpen = getSidebarDefault()
    // Coming back to the tab: pick up permission changes made while it was in the background (ADM-29).
    useEffect(() => {
        const onFocus = () => void userRefresher.refresh()
        window.addEventListener('focus', onFocus)
        return () => window.removeEventListener('focus', onFocus)
    }, [])
    return (
        <SearchProvider>
            <LayoutProvider>
                <SidebarProvider defaultOpen={defaultOpen}>
                    <SkipToMain />
                    <AppSidebar />
                    <SidebarInset
                        className={cn(
                            '@container/content',
                            'has-data-[layout=fixed]:h-svh',
                            'peer-data-[variant=inset]:has-data-[layout=fixed]:h-[calc(100svh-(var(--spacing)*4))]',
                        )}
                    >
                        {children ?? <Outlet />}
                        <UnsavedChangesGuard />
                        <SessionExpiredDialog />
                    </SidebarInset>
                </SidebarProvider>
            </LayoutProvider>
        </SearchProvider>
    )
}
