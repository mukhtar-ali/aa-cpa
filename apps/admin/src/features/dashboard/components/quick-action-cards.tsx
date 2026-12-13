import { tr } from '@/i18n/tr'
import { useNavigate } from '@tanstack/react-router'
import { FileText, MessageSquare, Users } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import type { DashboardStats } from '@/lib/dashboard-api'

interface QuickActionCardsProps {
  stats?: DashboardStats
  isLoading: boolean
}

interface QuickActionCardConfig {
  title: string
  count: number
  icon: typeof MessageSquare
  iconClass: string
  chipClass: string
  href: string
  /** Opens a tab of the target page, e.g. the applications tab of Careers. */
  search?: { tab: 'applications' }
}

export function QuickActionCards({ stats, isLoading }: QuickActionCardsProps) {
  const navigate = useNavigate()

  const cards: QuickActionCardConfig[] = [
    {
      title: tr('New contact messages'),
      count: stats?.contact.new ?? 0,
      icon: MessageSquare,
      iconClass: 'text-muted-foreground',
      chipClass: 'bg-muted',
      href: '/leads',
    },
    {
      title: tr('Pending applications'),
      count: stats?.jobs.pendingApplications ?? 0,
      icon: Users,
      iconClass: 'text-muted-foreground',
      chipClass: 'bg-muted',
      href: '/careers',
      search: { tab: 'applications' },
    },
    {
      title: tr('Content to publish'),
      count: (stats?.news.draft ?? 0) + (stats?.jobs.draft ?? 0),
      icon: FileText,
      iconClass: 'text-muted-foreground',
      chipClass: 'bg-muted',
      href: '/news',
    },
  ]

  return (
    <div className='grid gap-4 sm:grid-cols-2 lg:grid-cols-4'>
      {cards.map((card) => {
        const Icon = card.icon
        const hasAction = card.count > 0
        const open = () => navigate(card.search ? { to: card.href, search: card.search } : { to: card.href })
        return (
          <Card
            key={card.title}
            role='button'
            tabIndex={0}
            onClick={open}
            onKeyDown={(event) => {
              // A role="button" has to answer Enter and Space itself (ADM-36).
              if (event.target === event.currentTarget && (event.key === 'Enter' || event.key === ' ')) {
                event.preventDefault()
                open()
              }
            }}
            className={cn(
              'cursor-pointer transition-colors hover:border-primary/40',
              hasAction && 'border-l-4 border-l-primary',
            )}
          >
            <CardHeader className='flex flex-row items-center justify-between space-y-0 pb-2'>
              <CardTitle className='text-sm font-medium'>{card.title}</CardTitle>
              <div className={cn('rounded-lg p-2', card.chipClass)}>
                <Icon className={cn('h-4 w-4', card.iconClass)} />
              </div>
            </CardHeader>
            <CardContent>
              <div className='flex items-center gap-2'>
                <div className='text-2xl font-bold tabular-nums'>{isLoading ? '-' : card.count}</div>
                {!isLoading && hasAction && (
                  <Badge variant='secondary' className='text-xs'>
                    {tr('New')}
                  </Badge>
                )}
              </div>
            </CardContent>
          </Card>
        )
      })}
    </div>
  )
}
