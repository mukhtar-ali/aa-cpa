import { tr } from '@/i18n/tr'
import { createFileRoute } from '@tanstack/react-router'
import { useQueryClient } from '@tanstack/react-query'
import { PermissionEnum } from '@repo/shared'
import { MonitoringShell } from '@/features/monitoring/components/monitoring-shell'
import { PerformanceDashboard } from '@/features/monitoring/components/performance-dashboard'
import { requirePermission } from '@/lib/require-permission'

export const Route = createFileRoute('/_authenticated/monitoring/')({
  beforeLoad: requirePermission(PermissionEnum.MonitoringView),
  component: MonitoringPage,
})

function MonitoringPage() {
  const queryClient = useQueryClient()

  const handleRefresh = () => {
    void queryClient.invalidateQueries({ queryKey: ['monitoring', 'metrics'] })
    void queryClient.invalidateQueries({ queryKey: ['monitoring', 'overview'] })
  }

  return (
    <MonitoringShell
      activeTab='performance'
      title={tr('Performance monitoring')}
      description={tr('Track Core Web Vitals and performance metrics across your application')}
      onRefresh={handleRefresh}
    >
      <PerformanceDashboard />
    </MonitoringShell>
  )
}
