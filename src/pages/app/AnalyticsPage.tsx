import { useMemo, useState } from 'react'
import {
  Activity,
  AlertTriangle,
  BarChart3,
  CalendarDays,
  CheckCircle2,
  Download,
  Gauge,
  Radio,
  ShieldAlert,
  TimerReset,
  TrendingUp,
} from 'lucide-react'
import { PageHeader } from '@/components/domain/PageHeader'
import { StatCard } from '@/components/domain/StatCard'
import { EmptyState } from '@/components/domain/EmptyState'
import {
  AlertFrequencyChart,
  CoverageChart,
  DailyAverageChart,
  GasTrendChart,
  IncidentPieChart,
  WeeklyComparisonChart,
} from '@/components/charts/Charts'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { useReadings, useWorkspace } from '@/hooks/useWorkspace'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import {
  alertFrequency,
  buildSeries,
  facilitySafetyStats,
  incidentDistribution,
  summarizeReadings,
  telemetryCoverage,
  weeklyComparison,
} from '@/lib/analytics'
import { downloadBlob } from '@/lib/utils'
import { fmtAdc, fmtRelative } from '@/lib/format'
import type { SensorReading } from '@/lib/types'
import { useLanguage } from '@/providers/LanguageProvider'

const PERIODS = [
  { value: '1', label: 'Last 24 hours', days: 1 },
  { value: '7', label: 'Last 7 days', days: 7 },
  { value: '30', label: 'Last 30 days', days: 30 },
  { value: '90', label: 'Last 90 days', days: 90 },
]

export default function AnalyticsPage() {
  const { t } = useLanguage()
  useDocumentTitle(t('Analytics'))
  const workspace = useWorkspace()
  const [periodValue, setPeriodValue] = useState('7')
  const [facilityId, setFacilityId] = useState('all')
  const [deviceId, setDeviceId] = useState('all')
  const period = PERIODS.find((entry) => entry.value === periodValue) ?? PERIODS[1]

  const { data: readings = [], isLoading } = useReadings({
    facilityId: facilityId === 'all' ? undefined : facilityId,
    deviceId: deviceId === 'all' ? undefined : deviceId,
    limit: 12_000,
    order: 'asc',
  })

  const periodReadings = useMemo(() => {
    const from = Date.now() - period.days * 86_400_000
    return readings.filter((reading) => new Date(reading.timestamp).getTime() >= from)
  }, [readings, period.days])

  const trend = useMemo(
    () => buildSeries(periodReadings, period.days <= 2 ? 'minute' : period.days <= 14 ? 'hour' : 'day'),
    [periodReadings, period.days],
  )
  const daily = useMemo(() => buildSeries(periodReadings, 'day'), [periodReadings])
  const summary = useMemo(() => summarizeReadings(periodReadings), [periodReadings])
  const comparison = useMemo(() => weeklyComparison(readings), [readings])
  const frequency = useMemo(
    () => alertFrequency(workspace.alerts.filter((alert) => new Date(alert.createdAt).getTime() >= Date.now() - period.days * 86_400_000), Math.min(period.days, 30)),
    [workspace.alerts, period.days],
  )
  const coverage = useMemo(
    () =>
      telemetryCoverage(
        workspace.devices.filter((device) => facilityId === 'all' || device.facilityId === facilityId),
        readings,
        Math.min(period.days, 30),
      ),
    [workspace.devices, readings, facilityId, period.days],
  )
  const safetyStats = useMemo(
    () =>
      facilitySafetyStats(
        workspace.facilities,
        workspace.alerts.filter((alert) => new Date(alert.createdAt).getTime() >= Date.now() - period.days * 86_400_000),
      ),
    [workspace.facilities, workspace.alerts, period.days],
  )
  const incidents = useMemo(
    () =>
      incidentDistribution(
        workspace.incidents.filter((incident) => new Date(incident.openedAt).getTime() >= Date.now() - period.days * 86_400_000),
      ),
    [workspace.incidents, period.days],
  )

  const filteredDevices = useMemo(
    () => workspace.devices.filter((device) => facilityId === 'all' || device.facilityId === facilityId),
    [workspace.devices, facilityId],
  )

  const exportCsv = () => {
    const header = 'timestamp,device_id,facility,raw_adc,estimated_ppm,status,source\n'
    const rows = periodReadings
      .map((reading: SensorReading) => {
        const device = workspace.devices.find((entry) => entry.id === reading.deviceId)
        const facility = workspace.facilities.find((entry) => entry.id === reading.facilityId)
        return [
          reading.timestamp,
          device?.deviceId ?? reading.deviceId,
          facility?.name ?? '',
          reading.rawAdc,
          reading.estimatedPpm ?? '',
          reading.status,
          reading.source,
        ]
          .map((cell) => `"${String(cell).replace(/"/g, '""')}"`)
          .join(',')
      })
      .join('\n')
    downloadBlob(
      header + rows,
      `industrax-analytics-${new Date().toISOString().slice(0, 10)}.csv`,
      'text/csv;charset=utf-8',
    )
  }

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="Intelligence"
        title="Analytics"
        description="Trend, coverage and incident analysis from stored telemetry. Missing hardware data is left missing rather than invented."
        actions={
          <Button variant="secondary" size="sm" onClick={exportCsv} disabled={periodReadings.length === 0}>
            <Download /> Export CSV
          </Button>
        }
      />

      <Card>
        <CardContent className="flex flex-col gap-2 p-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-2">
            <CalendarDays className="h-3.5 w-3.5 text-ink-faint" />
            <div>
               <p className="text-xs font-medium text-ink">{t('Analysis scope')}</p>
              <p className="text-[10px] text-ink-faint">
                 {t(period.label)} · {periodReadings.length.toLocaleString()} {t('samples in the selected view')}
              </p>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-3 lg:flex">
            <Select value={periodValue} onValueChange={setPeriodValue}>
              <SelectTrigger className="lg:w-[160px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {PERIODS.map((entry) => (
                  <SelectItem key={entry.value} value={entry.value}>
                    {entry.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={facilityId} onValueChange={(value) => { setFacilityId(value); setDeviceId('all') }}>
              <SelectTrigger className="lg:w-[180px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All facilities</SelectItem>
                {workspace.facilities.map((facility) => (
                  <SelectItem key={facility.id} value={facility.id}>
                    {t(facility.name)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={deviceId} onValueChange={setDeviceId}>
              <SelectTrigger className="lg:w-[180px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All devices</SelectItem>
                {filteredDevices.map((device) => (
                  <SelectItem key={device.id} value={device.id}>
                    {t(device.name)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <StatCard label="Samples" value={summary.count.toLocaleString()} icon={Radio} hint={isLoading ? 'Loading telemetry…' : period.label} />
        <StatCard label="Average raw ADC" value={fmtAdc(summary.avg)} icon={Gauge} tone="accent" hint="Mean of stored samples" />
          <StatCard label="Peak raw ADC" value={fmtAdc(summary.max)} icon={TrendingUp} tone={summary.max && summary.max >= workspace.settings.defaultDangerAdc ? 'danger' : 'warning'} hint="Highest recorded sample" />
        <StatCard label="Alert events" value={frequency.reduce((sum, entry) => sum + entry.warning + entry.critical, 0)} icon={AlertTriangle} tone="warning" hint="Created in selected period" />
        <StatCard label="Telemetry sources" value={new Set(periodReadings.map((reading) => reading.source)).size} icon={Activity} hint="Demo and/or hardware" />
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader className="flex-row items-center justify-between">
            <div>
             <CardTitle>Gas reading trend</CardTitle>
               <p className="mt-1 text-2xs text-ink-faint">{t('Raw ADC across the selected devices and facilities')}</p>
            </div>
            <Badge variant="muted">ADC · not ppm</Badge>
          </CardHeader>
          <CardContent className="pt-1">
            {trend.length > 0 ? (
              <GasTrendChart
                data={trend}
                warningAdc={facilityId === 'all' && deviceId === 'all' ? workspace.settings.defaultWarningAdc : undefined}
                dangerAdc={facilityId === 'all' && deviceId === 'all' ? workspace.settings.defaultDangerAdc : undefined}
                height={300}
                showThresholds={facilityId === 'all' && deviceId === 'all'}
              />
            ) : (
              <EmptyState compact icon={Radio} title="No telemetry in this period" description="Stored readings will appear here when the simulator or hardware publishes." />
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <div>
             <CardTitle>Daily averages</CardTitle>
               <p className="mt-1 text-2xs text-ink-faint">{t('Days with stored samples only')}</p>
            </div>
            <Badge variant="muted">{daily.length} days</Badge>
          </CardHeader>
          <CardContent className="pt-1">
            {daily.length > 0 ? <DailyAverageChart data={daily} height={300} /> : <EmptyState compact icon={CalendarDays} title="No daily data" />}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
             <CardTitle>Weekly comparison</CardTitle>
             <p className="mt-1 text-2xs text-ink-faint">{t('Current seven days compared with the previous seven days')}</p>
          </CardHeader>
          <CardContent className="pt-1">
            <WeeklyComparisonChart data={comparison} height={250} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
             <CardTitle>Alert frequency</CardTitle>
             <p className="mt-1 text-2xs text-ink-faint">{t('Warning and critical alert creation by day')}</p>
          </CardHeader>
          <CardContent className="pt-1">
            <AlertFrequencyChart data={frequency} height={250} />
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="flex-row items-center justify-between">
            <div>
               <CardTitle>Device uptime and telemetry coverage</CardTitle>
               <p className="mt-1 text-2xs text-ink-faint">{t('Coverage is the share of expected hours with at least one stored sample')}</p>
            </div>
            <Badge variant="muted">{Math.min(period.days, 30)} day view</Badge>
          </CardHeader>
          <CardContent className="pt-1">
            {coverage.length > 0 ? (
              <CoverageChart data={coverage.map((entry) => ({ name: entry.name, coverage: entry.coverage }))} height={Math.max(220, coverage.length * 36)} />
            ) : (
              <EmptyState compact icon={TimerReset} title="No devices in this scope" />
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
             <CardTitle>Incident distribution</CardTitle>
             <p className="mt-1 text-2xs text-ink-faint">{t('Incident workflow states in the selected period')}</p>
          </CardHeader>
          <CardContent className="pt-1">
            {incidents.length > 0 ? <IncidentPieChart data={incidents} height={220} /> : <EmptyState compact icon={ShieldAlert} title="No incidents" />}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
           <CardTitle>Facility safety statistics</CardTitle>
           <p className="mt-1 text-2xs text-ink-faint">{t('Alert events and registered device count by facility')}</p>
        </CardHeader>
        <CardContent className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
          {safetyStats.map((entry) => (
            <div key={entry.name} className="rounded border border-border bg-surface-deep/35 p-3">
              <p className="truncate text-xs font-medium text-ink">{t(entry.name)}</p>
              <div className="mt-2 grid grid-cols-3 gap-1.5 text-center">
                <div>
                   <p className="label-caps">{t('Devices')}</p>
                  <p className="mono-readout mt-1 text-sm">{entry.devices}</p>
                </div>
                <div>
                   <p className="label-caps text-warn">{t('Warn')}</p>
                  <p className="mono-readout mt-1 text-sm text-warn">{entry.warnings}</p>
                </div>
                <div>
                   <p className="label-caps text-danger">{t('Critical')}</p>
                  <p className="mono-readout mt-1 text-sm text-danger">{entry.critical}</p>
                </div>
              </div>
            </div>
          ))}
          {safetyStats.length === 0 ? <EmptyState compact icon={CheckCircle2} title="No facilities" /> : null}
        </CardContent>
      </Card>

      <p className="flex items-center gap-2 text-[10px] text-ink-faint">
        <Activity className="h-3 w-3" />
          {t('Last telemetry update')} {t(fmtRelative(workspace.stats.lastUpdate))}. {t('Calibrated ppm estimates are shown only when the device calibration record is active.')}
      </p>
    </div>
  )
}
