import { createFileRoute } from '@tanstack/react-router'
import { useQueryClient } from '@tanstack/react-query'
import { PermissionEnum } from '@repo/shared'
import { ErrorsDashboard } from '@/features/monitoring/components/errors-dashboard'
import { MonitoringShell } from '@/features/monitoring/components/monitoring-shell'
import { requirePermission } from '@/lib/require-permission'

export const Route = createFileRoute('/_authenticated/monitoring/errors')({
  beforeLoad: requirePermission(PermissionEnum.MonitoringView),
  component: ErrorsPage,
})

function ErrorsPage() {
  const queryClient = useQueryClient()

  const handleRefresh = () => {
    void queryClient.invalidateQueries({ queryKey: ['monitoring', 'errors'] })
  }

  return (
    <MonitoringShell
      activeTab='errors'
      title='Error tracking'
      description='Monitor JavaScript errors, API failures, and unhandled rejections'
      onRefresh={handleRefresh}
    >
      <ErrorsDashboard />
    </MonitoringShell>
  )
}
