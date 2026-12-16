import { formatNumber } from '@/i18n/format'
import { getLanguage } from '@/i18n/current'
/**
 * AnalyticsDashboard Component
 *
 * Dashboard for user behavior analytics
 * Displays:
 * - Page view trends over time
 * - Custom event tracking
 * - Period selector (daily/hourly)
 * - Date range selector (7/30 days)
 */
import { tr } from '@/i18n/tr'
import { useState } from 'react'
import {
  Loader2,
  Eye,
  TrendingUp,
  TrendingDown,
  BarChart3,
} from 'lucide-react'
import { EmptyState } from '@/components/empty-state'
import { LoadError } from '@/components/load-error'
import {
  Card,
  CardContent,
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
import { useAnalytics, useAnalyticsOverview } from '../hooks/use-analytics'
import { AnalyticsChart } from './analytics-chart'
import { EventStatsCard } from './event-stats-card'

// ============= Overview Cards =============

function OverviewCards() {
  const { data: overview, isLoading, error, refetch } = useAnalyticsOverview()

  if (isLoading) {
    return (
      <div className='grid gap-4 md:grid-cols-3'>
        <Card className='animate-pulse'>
          <CardHeader className='gap-2.5'>
            <div className='h-4 w-24 rounded bg-muted' />
            <div className='h-3 w-32 rounded bg-muted' />
          </CardHeader>
          <CardContent>
            <div className='h-8 w-16 rounded bg-muted' />
          </CardContent>
        </Card>
      </div>
    )
  }

  if (error) {
    return <LoadError error={error} onRetry={() => void refetch()} />
  }

  const pageviewsToday = overview?.pageviews?.today ?? 0
  const pageviewsTrend = overview?.pageviews?.trend ?? 0

  return (
    <div className='grid gap-4 md:grid-cols-3'>
      {/* Page Views Card */}
      <Card>
        <CardHeader className='flex flex-row items-center justify-between pb-2'>
          <CardTitle className='text-sm font-medium'>
            {tr('Page views today')}
          </CardTitle>
          <Eye className='size-4 text-muted-foreground' />
        </CardHeader>
        <CardContent>
          <div className='text-2xl font-bold'>
            {formatNumber(pageviewsToday, getLanguage())}
          </div>
          {pageviewsTrend !== 0 && (
            <p className='flex items-center text-xs text-muted-foreground'>
              {pageviewsTrend > 0 ? (
                <>
                  <TrendingUp className='me-1 size-3 text-emerald-600 dark:text-emerald-400' />
                  <span className='text-emerald-600 dark:text-emerald-400'>+{pageviewsTrend}%</span>
                </>
              ) : (
                <>
                  <TrendingDown className='me-1 size-3 text-destructive' />
                  <span className='text-destructive'>{pageviewsTrend}%</span>
                </>
              )}
              <span className='ms-1'>{tr('from yesterday')}</span>
            </p>
          )}
        </CardContent>
      </Card>

      {/* Unique Events Card */}
      <EventStatsCard />

      {/* Total Events Card */}
      <Card>
        <CardHeader className='flex flex-row items-center justify-between pb-2'>
          <CardTitle className='text-sm font-medium'>{tr('Tracking status')}</CardTitle>
          <BarChart3 className='size-4 text-muted-foreground' />
        </CardHeader>
        <CardContent>
          <div className='text-2xl font-bold text-emerald-600 dark:text-emerald-400'>{tr('Active')}</div>
          <p className='text-xs text-muted-foreground'>
            {tr('Analytics tracking is enabled')}
          </p>
        </CardContent>
      </Card>
    </div>
  )
}

// ============= Charts Section =============

interface ChartsSectionProps {
  period: 'daily' | 'hourly'
  days: number
}

function ChartsSection({ period, days }: ChartsSectionProps) {
  const {
    data: pageViews,
    isLoading,
    error,
    refetch,
  } = useAnalytics({ period, name: 'pageview', days })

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

  if (!pageViews || pageViews.length === 0) {
    return (
      <Card>
        <CardContent className='p-0'>
          <EmptyState
            icon={Eye}
            title={tr('No analytics data available')}
            description={tr('Page views will appear once users navigate the application')}
          />
        </CardContent>
      </Card>
    )
  }

  return (
    <div className='flex flex-col gap-6'>
      {/* Page Views Chart */}
      <AnalyticsChart
        data={pageViews}
        title={tr('Page views trend')}
        description={tr('Number of page views over time')}
        eventName='pageview'
      />
    </div>
  )
}

// ============= Main AnalyticsDashboard Component =============

export function AnalyticsDashboard() {
  const [period, setPeriod] = useState<'daily' | 'hourly'>('daily')
  const [days, setDays] = useState(7)

  return (
    <div className='flex flex-col gap-6'>
      {/* Overview Cards */}
      <section>
        <h3 className='mb-4 text-lg font-semibold'>{tr('Overview')}</h3>
        <OverviewCards />
      </section>

      {/* Charts Section */}
      <section className='flex flex-col gap-4'>
        <div className='flex items-center justify-between'>
          <h3 className='text-lg font-semibold'>{tr('Analytics trends')}</h3>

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
        <ChartsSection period={period} days={days} />
      </section>
    </div>
  )
}
