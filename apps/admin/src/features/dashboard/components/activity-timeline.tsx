import { formatRelative } from '@/i18n/format'
import { getLanguage } from '@/i18n/current'
import { tr, trAny } from '@/i18n/tr'
import { Inbox, Mail, UserPlus } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import type { DashboardRecentActivityItem } from '@/lib/dashboard-api'

interface ActivityTimelineProps {
  items: DashboardRecentActivityItem[]
  isLoading: boolean
}

const TYPE_CONFIG: Record<
  DashboardRecentActivityItem['type'],
  { icon: typeof Mail; iconClass: string; chipClass: string; badgeLabel: string }
> = {
  contact: { icon: Mail, iconClass: 'text-muted-foreground', chipClass: 'bg-muted', badgeLabel: tr('Message') },
  application: { icon: UserPlus, iconClass: 'text-muted-foreground', chipClass: 'bg-muted', badgeLabel: tr('Application') },
  inquiry: { icon: Inbox, iconClass: 'text-muted-foreground', chipClass: 'bg-muted', badgeLabel: tr('Inquiry') },
}

export function ActivityTimeline({ items, isLoading }: ActivityTimelineProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{tr('Recent activity')}</CardTitle>
        <CardDescription>{tr('Latest contact messages, job applications, and inquiries.')}</CardDescription>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <p className='text-sm text-muted-foreground'>{tr('Loading...')}</p>
        ) : items.length === 0 ? (
          <p className='text-sm text-muted-foreground'>{tr('No recent activity yet.')}</p>
        ) : (
          <ul className='flex flex-col gap-4'>
            {items.map((item) => {
              const config = TYPE_CONFIG[item.type]
              const Icon = config.icon
              return (
                <li key={`${item.type}-${item.id}`} className='flex items-center gap-4'>
                  <div className={`flex size-9 shrink-0 items-center justify-center rounded-full ${config.chipClass}`}>
                    <Icon className={`size-4 ${config.iconClass}`} />
                  </div>
                  <div className='flex flex-1 flex-wrap items-center justify-between gap-2'>
                    <div className='flex flex-col gap-1'>
                      <p className='text-sm leading-none font-medium'>{trAny(item.label)}</p>
                      <p className='text-sm text-muted-foreground'>{trAny(item.subLabel)}</p>
                    </div>
                    <div className='flex items-center gap-2'>
                      <Badge variant='outline' className='text-xs'>
                        {config.badgeLabel}
                      </Badge>
                      <span className='text-xs text-muted-foreground'>
                        {formatRelative(item.createdAt, getLanguage())}
                      </span>
                    </div>
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  )
}
