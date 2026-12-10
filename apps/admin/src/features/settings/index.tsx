import { Outlet } from '@tanstack/react-router'
import { Bell, MailWarning, Search as SearchIcon, Radar, Send, Shield } from 'lucide-react'
import { Separator } from '@/components/ui/separator'
import { ConfigDrawer } from '@/components/config-drawer'
import { Header } from '@/components/layout/header'
import { Main } from '@/components/layout/main'
import { PageHeader } from '@/components/layout/page-header'
import { ProfileDropdown } from '@/components/profile-dropdown'
import { Search } from '@/components/search'
import { ThemeSwitch } from '@/components/theme-switch'
import { SidebarNav } from './components/sidebar-nav'

const sidebarNavGroups = [
  {
    title: 'SEO settings',
    items: [
      {
        title: 'SEO defaults',
        href: '/settings/seo',
        icon: <SearchIcon size={18} />,
      },
      {
        title: 'Tracking',
        href: '/settings/seo-tracking',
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
        href: '/settings/email',
        icon: <Send size={18} />,
      },
      {
        title: 'Notifications & retention',
        href: '/settings/notifications',
        icon: <Bell size={18} />,
      },
      {
        title: 'Email delivery',
        href: '/settings/email-delivery',
        icon: <MailWarning size={18} />,
      },
      {
        title: 'Spam & bot protection',
        href: '/settings/spam',
        icon: <Shield size={18} />,
      },
    ],
    icon: <SearchIcon size={18} />,
  },
]

export function Settings() {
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
            <SidebarNav groups={sidebarNavGroups} />
          </aside>
          <div className='flex w-full overflow-y-hidden p-1'>
            <Outlet />
          </div>
        </div>
      </Main>
    </>
  )
}
