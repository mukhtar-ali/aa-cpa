import { useState } from 'react'
import { ConfigDrawer } from '@/components/config-drawer'
import { Header } from '@/components/layout/header'
import { Main } from '@/components/layout/main'
import { PageActionsSlot } from '@/components/layout/page-actions-slot'
import { PageHeader } from '@/components/layout/page-header'
import { ProfileDropdown } from '@/components/profile-dropdown'
import { Search } from '@/components/search'
import { ThemeSwitch } from '@/components/theme-switch'

/** The frame of a content page: top bar, title and body. */
export function PageShell({
  title,
  description,
  actions,
  fixed,
  children,
}: {
  title: string
  description?: string
  actions?: React.ReactNode
  /** The page keeps to the window height and its panes scroll on their own (the settings pages). */
  fixed?: boolean
  children: React.ReactNode
}) {
  const [slot, setSlot] = useState<HTMLElement | null>(null)
  return (
    <PageActionsSlot.Provider value={slot}>
      <Header fixed>
        <Search className='me-auto' />
        <ThemeSwitch />
        <ConfigDrawer />
        <ProfileDropdown />
      </Header>
      <Main fixed={fixed} className={fixed ? undefined : 'flex flex-1 flex-col gap-4 sm:gap-6'}>
        <PageHeader title={title} description={description}>
          {actions}
          <div ref={setSlot} className='contents' />
        </PageHeader>
        {children}
      </Main>
    </PageActionsSlot.Provider>
  )
}
