import { tr } from '@/i18n/tr'
import { Link } from '@tanstack/react-router'
import { Menu, X } from 'lucide-react'
import markOnLight from '@/assets/brand/mark-on-light.svg'
import markOnDark from '@/assets/brand/mark-on-dark.svg'
import { cn } from '@/lib/utils'
import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from '@/components/ui/sidebar'
import { Button } from '../ui/button'

export function AppTitle() {
  const { setOpenMobile } = useSidebar()
  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <SidebarMenuButton
          size='lg'
          className='gap-0 py-0 hover:bg-transparent active:bg-transparent'
          asChild
        >
          <div>
            <Link
              to='/'
              onClick={() => setOpenMobile(false)}
              aria-label={tr('AlShubayshiri')}
              className='flex flex-1 items-center gap-2 overflow-hidden group-data-[collapsible=icon]:justify-center'
            >
              <img
                src={markOnLight}
                alt=''
                width={24}
                height={24}
                className='size-6 shrink-0 object-contain dark:hidden'
              />
              <img
                src={markOnDark}
                alt=''
                aria-hidden='true'
                width={24}
                height={24}
                className='hidden size-6 shrink-0 object-contain dark:block'
              />
              <span className='grid flex-1 text-start text-sm leading-tight group-data-[collapsible=icon]:hidden'>
                <span className='truncate font-bold'>{tr('AlShubayshiri')}</span>
                <span className='truncate text-xs'>{tr('Content management')}</span>
              </span>
            </Link>
            <ToggleSidebar className='group-data-[collapsible=icon]:hidden' />
          </div>
        </SidebarMenuButton>
      </SidebarMenuItem>
    </SidebarMenu>
  )
}

function ToggleSidebar({
  className,
  onClick,
  ...props
}: React.ComponentProps<typeof Button>) {
  const { toggleSidebar } = useSidebar()

  return (
    <Button
      data-sidebar='trigger'
      data-slot='sidebar-trigger'
      variant='ghost'
      size='icon'
      className={cn('aspect-square size-8 max-md:scale-125', className)}
      onClick={(event) => {
        onClick?.(event)
        toggleSidebar()
      }}
      aria-label={tr('Toggle sidebar')}
      {...props}
    >
      <X className='md:hidden' />
      <Menu className='max-md:hidden' />
      <span className='sr-only'>{tr('Toggle sidebar')}</span>
    </Button>
  )
}
