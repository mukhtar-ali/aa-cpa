/**
 * PerformanceDashboard Component
 *
 * Main dashboard for Core Web Vitals performance monitoring
 * Displays:
 * - Overview cards for each vital (LCP, FID, CLS, TTFB, INP)
 * - Trend charts for each vital
 * - Period selector (daily/hourly)
 * - Date range selector (7/30 days)
 */
import { tr } from '@/i18n/tr'
import { useState } from 'react'
import { Loader2, Activity } from 'lucide-react'
import { EmptyState } from '@/components/empty-state'
import { LoadError } from '@/components/load-error'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  SelectGroup,
} from '@/components/ui/select'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
  useMetrics,
  useMetricsOverview,
  METRIC_CONFIGS,
} from '../hooks/use-metrics'
import type { MetricType } from '../types'
import { MetricCard, EmptyMetricCard } from './metric-card'
import { VitalsChart } from './vitals-chart'

// ============= Metric Types Array =============

const METRIC_TYPES: MetricType[] = ['LCP', 'FID', 'CLS', 'TTFB', 'INP']

// ============= Overview Cards =============

function OverviewCards() {
  const { data: overview, isLoading, error, refetch } = useMetricsOverview()

  if (isLoading) {
    return (
      <div className='grid gap-4 md:grid-cols-2 lg:grid-cols-5'>
        {METRIC_TYPES.map((type) => (
          <Card key={type} className='animate-pulse'>
            <CardHeader className='gap-2.5'>
              <div className='h-4 w-24 rounded bg-muted' />
              <div className='h-3 w-32 rounded bg-muted' />
            </CardHeader>
            <CardContent>
              <div className='h-8 w-16 rounded bg-muted' />
            </CardContent>
          </Card>
        ))}
      </div>
    )
  }

  if (error) {
    return <LoadError error={error} onRetry={() => void refetch()} />
  }

  if (!overview) {
    return (
      <div className='grid gap-4 md:grid-cols-2 lg:grid-cols-5'>
        {METRIC_TYPES.map((type) => (
          <EmptyMetricCard key={type} type={type} />
        ))}
      </div>
    )
  }

  return (
    <div className='grid gap-4 md:grid-cols-2 lg:grid-cols-5'>
      <MetricCard type='LCP' value={overview.metrics.lcp_p75} />
      <MetricCard type='FID' value={overview.metrics.fid_p75} />
      <MetricCard type='CLS' value={overview.metrics.cls_p75} />
      <MetricCard type='TTFB' value={overview.metrics.ttfb_p75} />
      <MetricCard type='INP' value={overview.metrics.inp_p75} />
    </div>
  )
}

// ============= Metric Charts =============

interface MetricChartsProps {
  period: 'daily' | 'hourly'
  days: number
}

function MetricCharts({ period, days }: MetricChartsProps) {
  const {
    data: metrics,
    isLoading,
    error,
    refetch,
  } = useMetrics({ period, type: 'all', days })

  if (isLoading) {
    return (
      <div className='flex items-center justify-center py-12'>
        <Loader2 className='size-8 animate-spin text-muted-foreground' />
      </div>
    )
  }

  if (error) {
    return <LoadError error={error} onRetry={() => void refetch()} />
  }

  if (!metrics || metrics.length === 0) {
    return (
      <Card>
        <CardContent className='p-0'>
          <EmptyState
            icon={Activity}
            title={tr('No metrics data available')}
            description={tr('Performance metrics will appear once collected')}
          />
        </CardContent>
      </Card>
    )
  }

  return (
    <div className='flex flex-col gap-6'>
      {METRIC_TYPES.map((type) => (
        <VitalsChart key={type} data={metrics} type={type} />
      ))}
    </div>
  )
}

// ============= Main PerformanceDashboard Component =============

export function PerformanceDashboard() {
  const [period, setPeriod] = useState<'daily' | 'hourly'>('daily')
  const [days, setDays] = useState(7)

  return (
    <div className='flex flex-col gap-6'>
      {/* Header removed - moved to page layout */}

      {/* Overview Cards */}
      <section>
        <h3 className='mb-4 text-lg font-semibold'>
          {tr('Current performance (p75)')}
        </h3>
        <OverviewCards />
      </section>

      {/* Charts Section */}
      <section className='flex flex-col gap-4'>
        <div className='flex items-center justify-between'>
          <h3 className='text-lg font-semibold'>{tr('Performance trends')}</h3>

          {/* Controls */}
          <div className='flex items-center gap-4'>
            {/* Period Selector */}
            <div className='flex items-center gap-2'>
              <span className='text-sm text-muted-foreground'>{tr('Period:')}</span>
              <Tabs
                value={period}
                onValueChange={(v) => setPeriod(v as 'daily' | 'hourly')}
              >
                <TabsList className='grid w-full grid-cols-2'>
                  <TabsTrigger value='daily'>{tr('Daily')}</TabsTrigger>
                  <TabsTrigger value='hourly'>{tr('Hourly')}</TabsTrigger>
                </TabsList>
              </Tabs>
            </div>

            {/* Days Selector */}
            <div className='flex items-center gap-2'>
              <span className='text-sm text-muted-foreground'>{tr('Range:')}</span>
              <Select
                value={days.toString()}
                onValueChange={(v) => setDays(parseInt(v, 10))}
              >
                <SelectTrigger className='w-[120px]' aria-label={tr('Time range')}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    <SelectItem value='7'>{tr('Last 7 days')}</SelectItem>
                    <SelectItem value='14'>{tr('Last 14 days')}</SelectItem>
                    <SelectItem value='30'>{tr('Last 30 days')}</SelectItem>
                  </SelectGroup>
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>

        {/* Charts */}
        <MetricCharts period={period} days={days} />
      </section>

      {/* Info Section */}
      <Card>
        <CardHeader>
          <CardTitle>{tr('About Core Web Vitals')}</CardTitle>
          <CardDescription>
            {tr('Understanding the metrics and their impact on user experience')}
          </CardDescription>
        </CardHeader>
        <CardContent className='flex flex-col gap-4'>
          <div className='grid gap-4 md:grid-cols-2 lg:grid-cols-3'>
            {METRIC_TYPES.map((type) => {
              const config = METRIC_CONFIGS[type]
              return (
                <div key={type} className='flex flex-col gap-2'>
                  <div className='font-medium'>{config.name}</div>
                  <div className='text-sm text-muted-foreground'>
                    {config.description}
                  </div>
                  <div className='flex items-center gap-2 text-xs'>
                    <span className='text-emerald-600 dark:text-emerald-400'>
                      {tr('Good: ≤ {value}', { value: config.formatValue(config.thresholds.good * 1000) })}
                    </span>
                    <span className='text-muted-foreground'>|</span>
                    <span className='text-amber-600 dark:text-amber-400'>
                      {tr('Needs work: ≤ {value}', { value: config.formatValue(
                        config.thresholds.needsImprovement * 1000
                      ) })}
                    </span>
                  </div>
                </div>
              )
            })}
          </div>
          <div className='mt-4 rounded-lg bg-muted p-4 text-sm'>
            <p className='text-muted-foreground'>
              {tr('These metrics are collected from real user interactions and aggregated hourly/daily. The p75 value (75th percentile) represents the experience of most users, while p90 shows worst-case scenarios.')}
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
