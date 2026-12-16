import { formatDayMonth } from '@/i18n/format'
import { getLanguage } from '@/i18n/current'
import { tr } from '@/i18n/tr'
import { useMemo, useState } from 'react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { Calculator, Compass, Layers, Users } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { useDirection } from '@/context/direction-provider'
import { useLeadStats } from '../hooks/use-lead-stats'

type PeriodPreset = '7d' | '30d' | '90d' | 'custom'

function formatPeriodDates(preset: PeriodPreset): { from: string; to: string } {
  const to = new Date().toISOString().slice(0, 10)
  const days = preset === '7d' ? 7 : preset === '90d' ? 90 : 30
  const from = new Date(Date.now() - days * 86400000).toISOString().slice(0, 10)
  return { from, to }
}

const SOURCE_LABELS: Record<string, { ar: string; en: string }> = {
  quote: { ar: 'طلب عرض سعر', en: tr('Quote request') },
  contact: { ar: 'نموذج التواصل', en: tr('Contact form') },
  estimator: { ar: 'الحاسبة التقديرية', en: tr('Cost estimator') },
  service_page: { ar: 'صفحة الخدمة', en: tr('Service page') },
  careers: { ar: 'طلبات التوظيف', en: tr('Job applications') },
}

// shadcn's default selected state (bg-accent) is too faint here to read as the chosen period.
const SELECTED_PERIOD =
  'data-[state=on]:bg-primary data-[state=on]:text-primary-foreground data-[state=on]:hover:bg-primary/90 data-[state=on]:hover:text-primary-foreground'

export function LeadsOverview() {
  const { dir } = useDirection()
  const isRtl = dir === 'rtl'

  const [preset, setPreset] = useState<PeriodPreset>('30d')
  const [customFrom, setCustomFrom] = useState('')
  const [customTo, setCustomTo] = useState('')

  const dateRange = useMemo(() => {
    if (preset === 'custom') {
      return {
        from: customFrom || undefined,
        to: customTo || undefined,
      }
    }
    return formatPeriodDates(preset)
  }, [preset, customFrom, customTo])

  const { data: leadStats, isLoading } = useLeadStats(dateRange)

  const totalLeadsBySource = useMemo(
    () => (leadStats?.bySource ?? []).reduce((acc, curr) => acc + curr.count, 0),
    [leadStats]
  )

  const totalLeadsByService = useMemo(
    () => (leadStats?.byService ?? []).reduce((acc, curr) => acc + curr.count, 0),
    [leadStats]
  )

  const totalLeadsByPath = useMemo(
    () => (leadStats?.byPath ?? []).reduce((acc, curr) => acc + curr.count, 0),
    [leadStats]
  )

  const chartData = useMemo(() => {
    return (leadStats?.estimatorCompletions ?? []).map((item) => {
      const d = new Date(item.date)
      const label = isRtl
        ? `${d.getDate()}/${d.getMonth() + 1}`
        : formatDayMonth(d, getLanguage())
      return {
        date: item.date,
        label,
        count: item.count,
      }
    })
  }, [leadStats, isRtl])

  return (
    <div className='flex flex-col gap-4'>
      {/* Header & Period Filters */}
      <div className='flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between'>
        <div>
          <h2 className='text-xl font-bold tracking-tight'>
            {isRtl ? 'نظرة عامة على العملاء المحتملين' : tr('Leads overview')}
          </h2>
          <p className='text-xs text-muted-foreground'>
            {isRtl
              ? 'توزيع العملاء حسب المصدر والخدمة وصفحة الهبوط مع إكمالات الحاسبة التقديرية'
              : tr('Breakdown of leads by source, service, and landing page with estimator activity')}
          </p>
        </div>

        <ToggleGroup
          type='single'
          variant='outline'
          size='sm'
          value={preset}
          // Radix sends '' when the active item is clicked again; a period stays selected.
          onValueChange={(value) => value && setPreset(value as PeriodPreset)}
          aria-label={isRtl ? 'الفترة الزمنية' : tr('Period')}
        >
          <ToggleGroupItem value='7d' className={SELECTED_PERIOD}>
            {isRtl ? 'آخر 7 أيام' : tr('7 days')}
          </ToggleGroupItem>
          <ToggleGroupItem value='30d' className={SELECTED_PERIOD}>
            {isRtl ? 'آخر 30 يوم' : tr('30 days')}
          </ToggleGroupItem>
          <ToggleGroupItem value='90d' className={SELECTED_PERIOD}>
            {isRtl ? 'آخر 90 يوم' : tr('90 days')}
          </ToggleGroupItem>
          <ToggleGroupItem value='custom' className={SELECTED_PERIOD}>
            {isRtl ? 'مخصص' : tr('Custom')}
          </ToggleGroupItem>
        </ToggleGroup>
      </div>

      {preset === 'custom' && (
        <Card className='p-3'>
          <div className='flex flex-wrap items-center gap-3 text-xs'>
            <div className='flex items-center gap-2'>
              <span className='text-muted-foreground'>{isRtl ? 'من:' : tr('From:')}</span>
              <Input
                type='date'
                value={customFrom}
                onChange={(e) => setCustomFrom(e.target.value)}
                className='h-8 w-36 text-xs'
              />
            </div>
            <div className='flex items-center gap-2'>
              <span className='text-muted-foreground'>{isRtl ? 'إلى:' : tr('To:')}</span>
              <Input
                type='date'
                value={customTo}
                onChange={(e) => setCustomTo(e.target.value)}
                className='h-8 w-36 text-xs'
              />
            </div>
          </div>
        </Card>
      )}

      {/* Estimator Completions Daily Chart */}
      <Card>
        <CardHeader className='flex flex-row items-center justify-between pb-2'>
          <div>
            <CardTitle className='text-base font-semibold'>
              {isRtl ? 'إكمالات الحاسبة التقديرية يومياً' : tr('Daily estimator completions')}
            </CardTitle>
            <CardDescription className='text-xs'>
              {isRtl
                ? 'عدد المرات التي أكمل فيها المستخدمون نموذج حاسبة التكاليف التقديرية'
                : tr('Server-side completion events recorded from the interactive cost estimator')}
            </CardDescription>
          </div>
          <Calculator className='size-5 text-muted-foreground' />
        </CardHeader>
        <CardContent>
          <div className='h-56 w-full pt-2'>
            {isLoading ? (
              <div className='flex h-full items-center justify-center text-sm text-muted-foreground'>
                {isRtl ? 'جاري التحميل...' : tr('Loading chart...')}
              </div>
            ) : chartData.length === 0 ? (
              <div className='flex h-full items-center justify-center text-sm text-muted-foreground'>
                {isRtl ? 'لا توجد بيانات متاحة' : tr('No data available')}
              </div>
            ) : (
              <ResponsiveContainer width='100%' height='100%'>
                <BarChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray='3 3' className='stroke-muted' />
                  <XAxis dataKey='label' className='text-[10px] text-muted-foreground' />
                  <YAxis allowDecimals={false} className='text-[10px] text-muted-foreground' />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: 'var(--background)',
                      borderColor: 'var(--border)',
                      borderRadius: '0.375rem',
                      fontSize: '12px',
                    }}
                    labelFormatter={(_, payload) => payload?.[0]?.payload?.date || ''}
                    formatter={(val) => [val, isRtl ? 'الإكمالات' : tr('Completions')]}
                  />
                  <Bar dataKey='count' fill='var(--primary)' radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Three Ranked Breakdown Lists / Bars */}
      <div className='grid gap-4 md:grid-cols-3'>
        {/* Breakdown by Source */}
        <Card>
          <CardHeader className='pb-3'>
            <div className='flex items-center justify-between'>
              <CardTitle className='text-sm font-semibold'>
                {isRtl ? 'حسب المصدر' : tr('Leads by source')}
              </CardTitle>
              <Users className='size-4 text-muted-foreground' />
            </div>
            <CardDescription className='text-xs'>
              {isRtl ? `الإجمالي: ${totalLeadsBySource}` : tr('Total: {totalLeadsBySource}', { totalLeadsBySource })}
            </CardDescription>
          </CardHeader>
          <CardContent className='flex flex-col gap-3'>
            {isLoading ? (
              <div className='py-6 text-center text-xs text-muted-foreground'>
                {isRtl ? 'جاري التحميل...' : tr('Loading...')}
              </div>
            ) : (leadStats?.bySource ?? []).length === 0 ? (
              <div className='py-6 text-center text-xs text-muted-foreground'>
                {isRtl ? 'لا توجد بيانات' : tr('No leads recorded')}
              </div>
            ) : (
              (leadStats?.bySource ?? []).map((item, idx) => {
                const label = isRtl
                  ? SOURCE_LABELS[item.source]?.ar ?? item.source
                  : SOURCE_LABELS[item.source]?.en ?? item.source
                const pct =
                  totalLeadsBySource > 0 ? Math.round((item.count / totalLeadsBySource) * 100) : 0
                return (
                  <div key={item.source} className='flex flex-col gap-1'>
                    <div className='flex items-center justify-between text-xs'>
                      <span className='flex items-center gap-1.5 font-medium'>
                        <span className='text-[10px] text-muted-foreground'>#{idx + 1}</span>
                        {label}
                      </span>
                      <div className='flex items-center gap-1.5'>
                        <span className='text-[10px] text-muted-foreground'>{pct}%</span>
                        <Badge variant='secondary' className='h-5 px-1.5 text-xs font-semibold'>
                          {item.count}
                        </Badge>
                      </div>
                    </div>
                    <div className='h-1.5 w-full rounded-full bg-muted'>
                      <div
                        className='h-1.5 rounded-full bg-primary transition-all'
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                )
              })
            )}
          </CardContent>
        </Card>

        {/* Breakdown by Service */}
        <Card>
          <CardHeader className='pb-3'>
            <div className='flex items-center justify-between'>
              <CardTitle className='text-sm font-semibold'>
                {isRtl ? 'حسب الخدمة' : tr('Leads by service')}
              </CardTitle>
              <Layers className='size-4 text-muted-foreground' />
            </div>
            <CardDescription className='text-xs'>
              {isRtl ? `الإجمالي: ${totalLeadsByService}` : tr('Total: {totalLeadsByService}', { totalLeadsByService })}
            </CardDescription>
          </CardHeader>
          <CardContent className='flex flex-col gap-3'>
            {isLoading ? (
              <div className='py-6 text-center text-xs text-muted-foreground'>
                {isRtl ? 'جاري التحميل...' : tr('Loading...')}
              </div>
            ) : (leadStats?.byService ?? []).length === 0 ? (
              <div className='py-6 text-center text-xs text-muted-foreground'>
                {isRtl ? 'لا توجد بيانات' : tr('No service leads')}
              </div>
            ) : (
              (leadStats?.byService ?? []).map((item, idx) => {
                const pct =
                  totalLeadsByService > 0 ? Math.round((item.count / totalLeadsByService) * 100) : 0
                return (
                  <div key={item.serviceId ?? 'unassigned'} className='flex flex-col gap-1'>
                    <div className='flex items-center justify-between text-xs'>
                      <span className='flex items-center gap-1.5 truncate font-medium'>
                        <span className='text-[10px] text-muted-foreground'>#{idx + 1}</span>
                        <span className='truncate'>{item.name}</span>
                      </span>
                      <div className='flex items-center gap-1.5 shrink-0'>
                        <span className='text-[10px] text-muted-foreground'>{pct}%</span>
                        <Badge variant='secondary' className='h-5 px-1.5 text-xs font-semibold'>
                          {item.count}
                        </Badge>
                      </div>
                    </div>
                    <div className='h-1.5 w-full rounded-full bg-muted'>
                      <div
                        className='h-1.5 rounded-full bg-primary transition-all'
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                )
              })
            )}
          </CardContent>
        </Card>

        {/* Breakdown by Landing Page */}
        <Card>
          <CardHeader className='pb-3'>
            <div className='flex items-center justify-between'>
              <CardTitle className='text-sm font-semibold'>
                {isRtl ? 'حسب صفحة الهبوط' : tr('Leads by landing page')}
              </CardTitle>
              <Compass className='size-4 text-muted-foreground' />
            </div>
            <CardDescription className='text-xs'>
              {isRtl ? `الإجمالي: ${totalLeadsByPath}` : tr('Total: {totalLeadsByPath}', { totalLeadsByPath })}
            </CardDescription>
          </CardHeader>
          <CardContent className='flex flex-col gap-3'>
            {isLoading ? (
              <div className='py-6 text-center text-xs text-muted-foreground'>
                {isRtl ? 'جاري التحميل...' : tr('Loading...')}
              </div>
            ) : (leadStats?.byPath ?? []).length === 0 ? (
              <div className='py-6 text-center text-xs text-muted-foreground'>
                {isRtl ? 'لا توجد بيانات' : tr('No paths recorded')}
              </div>
            ) : (
              (leadStats?.byPath ?? []).map((item, idx) => {
                const pct =
                  totalLeadsByPath > 0 ? Math.round((item.count / totalLeadsByPath) * 100) : 0
                return (
                  <div key={item.path} className='flex flex-col gap-1'>
                    <div className='flex items-center justify-between text-xs'>
                      <span className='flex items-center gap-1.5 truncate font-medium font-mono text-[11px]'>
                        <span className='text-[10px] font-sans text-muted-foreground'>#{idx + 1}</span>
                        <span className='truncate'>{item.path}</span>
                      </span>
                      <div className='flex items-center gap-1.5 shrink-0'>
                        <span className='text-[10px] text-muted-foreground'>{pct}%</span>
                        <Badge variant='secondary' className='h-5 px-1.5 text-xs font-semibold'>
                          {item.count}
                        </Badge>
                      </div>
                    </div>
                    <div className='h-1.5 w-full rounded-full bg-muted'>
                      <div
                        className='h-1.5 rounded-full bg-primary transition-all'
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                )
              })
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
