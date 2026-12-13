import { tr } from '@/i18n/tr'
import { createFileRoute } from '@tanstack/react-router'
import { useQueryClient } from '@tanstack/react-query'
import { PermissionEnum } from '@repo/shared'
import { AnalyticsDashboard } from '@/features/monitoring/components/analytics-dashboard'
import { MonitoringShell } from '@/features/monitoring/components/monitoring-shell'
import { requirePermission } from '@/lib/require-permission'

export const Route = createFileRoute('/_authenticated/monitoring/analytics')({
  beforeLoad: requirePermission(PermissionEnum.MonitoringView),
  component: AnalyticsPage,
})

function AnalyticsPage() {
  const queryClient = useQueryClient()

  const handleRefresh = () => {
    void queryClient.invalidateQueries({ queryKey: ['monitoring', 'analytics'] })
    void queryClient.invalidateQueries({ queryKey: ['monitoring', 'overview'] })
  }

  return (
    <MonitoringShell
      activeTab='analytics'
      title={tr('User behavior analytics')}
      description={tr('Track page views, user interactions, and custom events across your application')}
      onRefresh={handleRefresh}
    >
      <AnalyticsDashboard />
    </MonitoringShell>
  )
}
