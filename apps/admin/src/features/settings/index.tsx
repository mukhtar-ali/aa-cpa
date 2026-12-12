import { Outlet } from '@tanstack/react-router'
import { Bell, MailWarning, Search as SearchIcon, Radar, Send, Shield, Wrench } from 'lucide-react'
import { Separator } from '@/components/ui/separator'
import { ConfigDrawer } from '@/components/config-drawer'
import { Header } from '@/components/layout/header'
import { Main } from '@/components/layout/main'
import { PageHeader } from '@/components/layout/page-header'
import { ProfileDropdown } from '@/components/profile-dropdown'
import { Search } from '@/components/search'
import { ThemeSwitch } from '@/components/theme-switch'
import { useT } from '@/i18n/use-t'
import { SETTINGS_PAGES } from '@/lib/page-permissions'
import { useAuthStore } from '@/stores/auth-store'
import { SidebarNav } from './components/sidebar-nav'

const sidebarNavGroups = [
  {
    title: 'SEO settings',
    items: [
      {
        title: 'SEO defaults',
        href: '/settings/seo' as const,
        icon: <SearchIcon size={18} />,
      },
      {
        title: 'Tracking',
        href: '/settings/seo-tracking' as const,
        icon: <Radar size={18} />,
      },
    ],
    icon: <SearchIcon size={18} />,
  },
  {
    title: 'System settings',
    items: [
      {
        title: 'Email settings',
        href: '/settings/email' as const,
        icon: <Send size={18} />,
      },
      {
        title: 'Notifications & retention',
        href: '/settings/notifications' as const,
        icon: <Bell size={18} />,
      },
      {
        title: 'Email delivery',
        href: '/settings/email-delivery' as const,
        icon: <MailWarning size={18} />,
      },
      {
        title: 'Spam & bot protection',
        href: '/settings/spam' as const,
        icon: <Shield size={18} />,
      },
      {
        title: 'Maintenance & refresh',
        titleKey: 'nav.system' as const,
        href: '/settings/system' as const,
        icon: <Wrench size={18} />,
      },
    ],
    icon: <SearchIcon size={18} />,
  },
]

export function Settings() {
  const t = useT()
  const permissions = useAuthStore((state) => state.auth.user?.permissions)
  // Only the screens the role allows; a group left empty is not shown.
  const groups = sidebarNavGroups
    .map((group) => ({
      ...group,
      items: group.items
        .filter((item) => permissions?.includes(SETTINGS_PAGES[item.href]))
        .map((item) => ('titleKey' in item && item.titleKey ? { ...item, title: t(item.titleKey) } : item)),
    }))
    .filter((group) => group.items.length > 0)
  return (
    <>
      {/* ===== Top Heading ===== */}
      <Header fixed>
        <Search className='me-auto' />
        <ThemeSwitch />
        <ConfigDrawer />
        <ProfileDropdown />
      </Header>

      <Main fixed>
        <PageHeader title='System settings' description='Configure SEO defaults, tracking, email, notifications, and spam protection.' />
        <Separator className='my-4 lg:my-6' />
        <div className='flex flex-1 flex-col space-y-2 overflow-hidden md:space-y-2 lg:flex-row lg:space-y-0 lg:gap-12'>
          <aside className='top-0 lg:sticky lg:w-1/5'>
            <SidebarNav groups={groups} />
          </aside>
          <div className='flex w-full overflow-y-hidden p-1'>
            <Outlet />
          </div>
        </div>
      </Main>
    </>
  )
}
