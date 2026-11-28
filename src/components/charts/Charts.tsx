import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import type { SeriesPoint } from '@/lib/analytics'
import { cn } from '@/lib/utils'
import { useLanguage } from '@/providers/LanguageProvider'

const axisProps = {
  stroke: 'rgba(148,163,184,0.25)',
  tickLine: false,
  axisLine: false,
  tick: { fill: '#64748b', fontSize: 10 },
}

function ChartTooltip({
  active,
  payload,
  label,
  unit = 'ADC',
}: {
  active?: boolean
  payload?: Array<{ value?: number | string; name?: string; color?: string; dataKey?: string }>
  label?: string
  unit?: string
}) {
  const { t } = useLanguage()
  if (!active || !payload?.length) return null
  return (
    <div className="rounded border border-border-strong bg-surface-raised/95 px-3 py-2 shadow-lift backdrop-blur">
      <p className="mb-1.5 font-mono text-2xs text-ink-faint">{label}</p>
      {payload.map((entry, index) => (
        <div key={index} className="flex items-center justify-between gap-4 text-2xs">
          <span className="flex items-center gap-1.5 text-ink-muted">
            <span className="h-1.5 w-1.5 rounded-full" style={{ background: entry.color }} />
            {entry.name ? t(entry.name) : ''}
          </span>
          <span className="font-mono font-medium text-ink">
            {typeof entry.value === 'number'
              ? `${entry.value.toLocaleString('en-US')}${unit ? ` ${unit}` : ''}`
              : '—'}
          </span>
        </div>
      ))}
    </div>
  )
}

export function GasTrendChart({
  data,
  warningAdc,
  dangerAdc,
  height = 260,
  showThresholds = true,
  className,
}: {
  data: SeriesPoint[]
  warningAdc?: number
  dangerAdc?: number
  height?: number
  showThresholds?: boolean
  className?: string
}) {
  const { t } = useLanguage()
  const max = Math.max(
    dangerAdc ?? 2600,
    ...data.map((d) => d.adc),
  )
  return (
    <div className={cn('w-full', className)} style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -18 }}>
          <defs>
            <linearGradient id="gasFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#20B8A5" stopOpacity={0.22} />
              <stop offset="100%" stopColor="#20B8A5" stopOpacity={0.01} />
            </linearGradient>
          </defs>
          <CartesianGrid vertical={false} strokeDasharray="3 3" />
          <XAxis dataKey="label" {...axisProps} minTickGap={32} />
          <YAxis
            {...axisProps}
            domain={[0, Math.ceil(max * 1.12)]}
            width={48}
            tickFormatter={(v: number) => v.toLocaleString('en-US')}
          />
          <Tooltip content={<ChartTooltip />} />
          {showThresholds && warningAdc ? (
            <ReferenceLine
              y={warningAdc}
              stroke="#F59E0B"
              strokeDasharray="4 4"
              strokeOpacity={0.6}
               label={{ value: t('WARNING'), position: 'insideTopRight', fill: '#F59E0B', fontSize: 9 }}
            />
          ) : null}
          {showThresholds && dangerAdc ? (
            <ReferenceLine
              y={dangerAdc}
              stroke="#EF4444"
              strokeDasharray="4 4"
              strokeOpacity={0.65}
               label={{ value: t('DANGER'), position: 'insideTopRight', fill: '#EF4444', fontSize: 9 }}
            />
          ) : null}
          <Area
            type="monotone"
            dataKey="adc"
            name="Raw ADC"
            stroke="#20B8A5"
            strokeWidth={1.6}
            fill="url(#gasFill)"
            dot={false}
            activeDot={{ r: 3, strokeWidth: 0, fill: '#20B8A5' }}
            isAnimationActive={false}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  )
}

export function MiniSparkline({
  data,
  color = '#20B8A5',
  height = 44,
}: {
  data: Array<{ adc: number }>
  color?: string
  height?: number
}) {
  const { t } = useLanguage()
  if (data.length < 2) {
    return <div className="flex h-11 items-center text-2xs text-ink-faint">{t('Awaiting samples')}</div>
  }
  return (
    <div style={{ height }} className="w-full">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data}>
          <Line type="monotone" dataKey="adc" stroke={color} strokeWidth={1.4} dot={false} isAnimationActive={false} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
}

export function DailyAverageChart({
  data,
  height = 260,
}: {
  data: SeriesPoint[]
  height?: number
}) {
  const { t } = useLanguage()
  return (
    <div style={{ height }} className="w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -18 }}>
          <CartesianGrid vertical={false} strokeDasharray="3 3" />
          <XAxis dataKey="label" {...axisProps} />
          <YAxis {...axisProps} width={48} tickFormatter={(v: number) => v.toLocaleString('en-US')} />
          <Tooltip content={<ChartTooltip />} cursor={{ fill: 'rgba(148,163,184,0.05)' }} />
           <Bar dataKey="adc" name={t('Daily average')} fill="#20B8A5" fillOpacity={0.55} radius={[2, 2, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}

export function WeeklyComparisonChart({
  data,
  height = 260,
}: {
  data: Array<{ label: string; current: number | null; previous: number | null }>
  height?: number
}) {
  const { t } = useLanguage()
  return (
    <div style={{ height }} className="w-full">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -18 }}>
          <CartesianGrid vertical={false} strokeDasharray="3 3" />
          <XAxis dataKey="label" {...axisProps} />
          <YAxis {...axisProps} width={48} tickFormatter={(v: number) => v.toLocaleString('en-US')} />
          <Tooltip content={<ChartTooltip />} />
          <Legend
            iconType="plainline"
            wrapperStyle={{ fontSize: 10, color: '#94A3B8', paddingTop: 6 }}
          />
          <Line
            type="monotone"
            dataKey="current"
             name={t('This week')}
            stroke="#20B8A5"
            strokeWidth={1.8}
            dot={{ r: 2, fill: '#20B8A5' }}
            connectNulls
            isAnimationActive={false}
          />
          <Line
            type="monotone"
            dataKey="previous"
             name={t('Previous week')}
            stroke="#64748B"
            strokeWidth={1.4}
            strokeDasharray="4 3"
            dot={false}
            connectNulls
            isAnimationActive={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
}

export function AlertFrequencyChart({
  data,
  height = 240,
}: {
  data: Array<{ label: string; warning: number; critical: number }>
  height?: number
}) {
  const { t } = useLanguage()
  return (
    <div style={{ height }} className="w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -24 }}>
          <CartesianGrid vertical={false} strokeDasharray="3 3" />
          <XAxis dataKey="label" {...axisProps} minTickGap={20} />
          <YAxis {...axisProps} width={36} allowDecimals={false} />
          <Tooltip content={<ChartTooltip unit="" />} cursor={{ fill: 'rgba(148,163,184,0.05)' }} />
          <Legend iconType="square" wrapperStyle={{ fontSize: 10, color: '#94A3B8', paddingTop: 6 }} />
           <Bar dataKey="warning" name={t('Warning')} stackId="a" fill="#F59E0B" fillOpacity={0.7} radius={[0, 0, 0, 0]} />
           <Bar dataKey="critical" name={t('Critical')} stackId="a" fill="#EF4444" fillOpacity={0.8} radius={[2, 2, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}

export function CoverageChart({
  data,
  height = 220,
}: {
  data: Array<{ name: string; coverage: number }>
  height?: number
}) {
  const { t } = useLanguage()
  return (
    <div style={{ height }} className="w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ top: 4, right: 24, bottom: 0, left: 8 }}>
          <CartesianGrid horizontal={false} strokeDasharray="3 3" />
          <XAxis type="number" domain={[0, 100]} {...axisProps} tickFormatter={(v: number) => `${v}%`} />
          <YAxis type="category" dataKey="name" {...axisProps} width={120} />
          <Tooltip content={<ChartTooltip unit="%" />} cursor={{ fill: 'rgba(148,163,184,0.05)' }} />
           <Bar dataKey="coverage" name={t('Coverage')} radius={[0, 2, 2, 0]} barSize={12}>
            {data.map((entry, index) => (
              <Cell
                key={index}
                fill={entry.coverage >= 80 ? '#22C55E' : entry.coverage >= 50 ? '#F59E0B' : '#EF4444'}
                fillOpacity={0.7}
              />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}

export function IncidentPieChart({
  data,
  height = 220,
}: {
  data: Array<{ name: string; value: number }>
  height?: number
}) {
  const { t } = useLanguage()
  const COLORS = ['#EF4444', '#F59E0B', '#22C55E']
  return (
    <div style={{ height }} className="w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ top: 4, right: 24, bottom: 0, left: 8 }}>
          <CartesianGrid horizontal={false} strokeDasharray="3 3" />
          <XAxis type="number" {...axisProps} allowDecimals={false} />
          <YAxis type="category" dataKey="name" {...axisProps} width={96} />
          <Tooltip content={<ChartTooltip unit="" />} cursor={{ fill: 'rgba(148,163,184,0.05)' }} />
           <Bar dataKey="value" name={t('Incidents')} radius={[0, 2, 2, 0]} barSize={16}>
            {data.map((_, index) => (
              <Cell key={index} fill={COLORS[index % COLORS.length]} fillOpacity={0.75} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}
