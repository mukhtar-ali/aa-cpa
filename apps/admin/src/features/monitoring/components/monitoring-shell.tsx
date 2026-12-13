import { tr } from '@/i18n/tr'
import { Link } from '@tanstack/react-router'
import { RefreshCw } from 'lucide-react'
import { PageShell } from '@/components/layout/page-shell'
import { Button } from '@/components/ui/button'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'

export type MonitoringTab = 'performance' | 'analytics' | 'errors'

const MONITORING_TABS: { value: MonitoringTab; label: string; to: '/monitoring' | '/monitoring/analytics' | '/monitoring/errors' }[] = [
  { value: 'performance', label: tr('Performance'), to: '/monitoring' },
  { value: 'analytics', label: tr('Analytics'), to: '/monitoring/analytics' },
  { value: 'errors', label: tr('Errors'), to: '/monitoring/errors' },
]

interface MonitoringShellProps {
  activeTab: MonitoringTab
  title: string
  description: string
  onRefresh: () => void
  children: React.ReactNode
}

export function MonitoringShell({
  activeTab,
  title,
  description,
  onRefresh,
  children,
}: MonitoringShellProps) {
  return (
    <PageShell
      title={title}
      description={description}
      actions={
        <Button variant='outline' onClick={onRefresh}>
          <RefreshCw className='me-2 h-4 w-4' />
          {tr('Refresh')}
        </Button>
      }
    >
      <Tabs value={activeTab} activationMode='manual' className='space-y-4'>
        <div className='w-full overflow-x-auto pb-2'>
          <TabsList>
            {MONITORING_TABS.map((tab) => (
              <TabsTrigger key={tab.value} value={tab.value} asChild>
                <Link to={tab.to}>{tab.label}</Link>
              </TabsTrigger>
            ))}
          </TabsList>
        </div>
        {children}
      </Tabs>
    </PageShell>
  )
}
