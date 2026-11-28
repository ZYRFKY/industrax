import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Building2,
  CheckCircle2,
  Cpu,
  Gauge,
  History,
  Radio,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Siren,
  TriangleAlert,
  Wifi,
  WifiOff,
  Zap,
} from 'lucide-react'
import { PageHeader } from '@/components/domain/PageHeader'
import { StatCard } from '@/components/domain/StatCard'
import { ConditionBadge, ConditionLabel, SourceBadge, StatusDot } from '@/components/domain/StatusBadge'
import { DemoStatusStrip } from '@/components/domain/DemoStatusStrip'
import { DeviceTable } from '@/components/domain/DeviceTable'
import { AlertListRow } from '@/components/domain/AlertListRow'
import { EmptyState } from '@/components/domain/EmptyState'
import { GasTrendChart } from '@/components/charts/Charts'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { useActivity, useReadings, useSystemMode, useWorkspace } from '@/hooks/useWorkspace'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { buildSeries } from '@/lib/analytics'
import { fmtAdc, fmtRelative, fmtTime, fmtVoltage } from '@/lib/format'
import { cn } from '@/lib/utils'
import type { ActivityLog } from '@/lib/types'
import { useLanguage } from '@/providers/LanguageProvider'

const ACTIVITY_ICONS: Record<ActivityLog['category'], typeof Activity> = {
  alert: AlertTriangle,
  device: Cpu,
  command: Zap,
  auth: ShieldCheck,
  system: Activity,
  facility: Building2,
  team: ShieldCheck,
}

export default function OverviewPage() {
  const { t } = useLanguage()
  useDocumentTitle(t('Operations overview'))
  const workspace = useWorkspace()
  const { data: activity = [] } = useActivity(8)
  const { mode } = useSystemMode()
  const queryClient = useQueryClient()
  const [facilityId, setFacilityId] = useState('all')
  const [selectedDeviceId, setSelectedDeviceId] = useState<string | null>(null)

  const scopedDevices = useMemo(
    () => (facilityId === 'all' ? workspace.devices : workspace.devices.filter((d) => d.facilityId === facilityId)),
    [workspace.devices, facilityId],
  )

  useEffect(() => {
    if (scopedDevices.length === 0) {
      setSelectedDeviceId(null)
      return
    }
    if (!selectedDeviceId || !scopedDevices.some((d) => d.id === selectedDeviceId)) {
      const preferred = scopedDevices.find((d) => d.status === 'online') ?? scopedDevices[0]
      setSelectedDeviceId(preferred.id)
    }
  }, [scopedDevices, selectedDeviceId])

  const selectedDevice = scopedDevices.find((d) => d.id === selectedDeviceId) ?? null
  const { data: readings = [] } = useReadings({ deviceId: selectedDeviceId ?? undefined, limit: 240 })
  const series = useMemo(() => buildSeries(readings, 'minute').slice(-120), [readings])

  const activeAlerts = useMemo(
    () =>
      [...workspace.activeAlerts].sort((a, b) => {
        const rank = (s: string) => (s === 'critical' ? 2 : s === 'warning' ? 1 : 0)
        return rank(b.severity) - rank(a.severity) || b.createdAt.localeCompare(a.createdAt)
      }),
    [workspace.activeAlerts],
  )

  const scopedStats = useMemo(() => {
    const devices = scopedDevices
    const online = devices.filter((d) => d.status === 'online').length
    const offline = devices.filter((d) => d.status === 'offline').length
    const avg = devices
      .map((d) => d.latestReading?.rawAdc)
      .filter((v): v is number => typeof v === 'number')
    return {
      total: devices.length,
      online,
      offline,
      avg: avg.length ? Math.round(avg.reduce((a, b) => a + b, 0) / avg.length) : null,
      activeWarnings: workspace.alerts.filter(
        (a) =>
          a.status !== 'resolved' &&
          (a.severity === 'warning' || a.type === 'gas_warning') &&
          (facilityId === 'all' || a.facilityId === facilityId),
      ).length,
      criticalIncidents: workspace.incidents.filter(
        (i) =>
          i.status !== 'resolved' &&
          i.severity === 'critical' &&
          (facilityId === 'all' || i.facilityId === facilityId),
      ).length,
    }
  }, [scopedDevices, workspace.alerts, workspace.incidents, facilityId])

  const condition = workspace.condition.condition
  const lastReading = selectedDevice?.latestReading ?? null

  if (workspace.isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-12 w-72" />
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {Array.from({ length: 5 }).map((_, index) => (
            <Skeleton key={index} className="h-[104px]" />
          ))}
        </div>
        <Skeleton className="h-64" />
        <Skeleton className="h-72" />
      </div>
    )
  }

  if (workspace.devices.length === 0) {
    return (
      <div className="space-y-5">
        <PageHeader
          eyebrow="Command center"
          title="Operations overview"
           description="Your workspace is ready. Register the first ESP32 device or use the demo simulator to explore the monitoring workflow."
        />
        <EmptyState
          icon={Radio}
           title="No devices registered yet"
          description="Register an ESP32 + MQ-2 node to begin monitoring, or open the demo simulator to generate labelled test telemetry."
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <Button asChild>
                 <Link to="/app/devices">{t('Register device')}</Link>
              </Button>
              <Button asChild variant="secondary">
                 <Link to="/app/demo">{t('Open simulator')}</Link>
              </Button>
            </div>
          }
        />
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="Command center"
        title="Operations overview"
        description="Environmental condition, live gas telemetry, device availability and open safety events across your facilities."
        actions={
          <>
            <Select value={facilityId} onValueChange={setFacilityId}>
              <SelectTrigger className="w-[190px]">
                <Building2 className="mr-1 h-3.5 w-3.5 text-ink-faint" />
                 <SelectValue placeholder={t('All facilities')} />
              </SelectTrigger>
              <SelectContent>
                 <SelectItem value="all">{t('All facilities')}</SelectItem>
                {workspace.facilities.map((facility) => (
                  <SelectItem key={facility.id} value={facility.id}>
                    {t(facility.name)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button
              variant="secondary"
              size="icon"
               aria-label={t('Refresh data')}
              onClick={() => void queryClient.invalidateQueries()}
            >
              <RefreshCw />
            </Button>
          </>
        }
      />

      <DemoStatusStrip />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
         <StatCard label="Registered devices" value={scopedStats.total} icon={Cpu} hint="Active fleet in scope" />
        <StatCard
          label="Online"
          value={scopedStats.online}
          icon={Wifi}
          tone="safe"
           hint={`${scopedStats.offline} ${t('offline')}`}
          footer={
            <span className="flex items-center justify-between text-[10px] text-ink-faint">
               <span>{t('Availability')}</span>
              <span className="font-mono text-ink-muted">
                {scopedStats.total ? Math.round((scopedStats.online / scopedStats.total) * 100) : 0}%
              </span>
            </span>
          }
        />
        <StatCard
          label="Active warnings"
          value={scopedStats.activeWarnings}
          icon={AlertTriangle}
          tone={scopedStats.activeWarnings > 0 ? 'warning' : 'default'}
          hint="Unresolved warning alerts"
        />
        <StatCard
          label="Critical incidents"
          value={scopedStats.criticalIncidents}
          icon={Siren}
          tone={scopedStats.criticalIncidents > 0 ? 'danger' : 'default'}
          hint="Open critical incidents"
        />
        <StatCard
          label="Average raw ADC"
          value={fmtAdc(scopedStats.avg)}
          icon={Gauge}
          tone="accent"
          hint={
            workspace.stats.averageVoltage !== null
               ? t('≈ {{voltage}} across reporting devices', {
                   voltage: fmtVoltage(workspace.stats.averageVoltage),
                 })
               : t('No current samples')
          }
        />
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <div className="space-y-4 xl:col-span-2">
          {/* CONDITION */}
          <Card className="overflow-hidden">
            <div
              className={cn(
                'h-0.5 w-full',
                condition === 'safe' && 'bg-safe/70',
                condition === 'warning' && 'bg-warn/80',
                condition === 'danger' && 'bg-danger/80',
                condition === 'unknown' && 'bg-border',
              )}
            />
            <CardContent className="p-5">
              <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0">
             <p className="label-caps">{t('Environmental condition')}</p>
                  <div className="mt-2 flex items-center gap-3">
                    <span
                      className={cn(
                        'flex h-11 w-11 items-center justify-center rounded-md border',
                        condition === 'safe' && 'border-safe/30 bg-safe/10 text-safe',
                        condition === 'warning' && 'border-warn/30 bg-warn/10 text-warn',
                        condition === 'danger' && 'border-danger/30 bg-danger/10 text-danger',
                        condition === 'unknown' && 'border-border bg-white/[0.03] text-ink-faint',
                      )}
                    >
                      {condition === 'safe' ? (
                        <ShieldCheck className="h-5 w-5" />
                      ) : condition === 'danger' ? (
                        <Siren className="h-5 w-5" />
                      ) : condition === 'warning' ? (
                        <TriangleAlert className="h-5 w-5" />
                      ) : (
                        <Activity className="h-5 w-5" />
                      )}
                    </span>
                    <div>
                      <p
                        className={cn(
                          'font-display text-2xl font-semibold uppercase tracking-wide',
                          condition === 'safe' && 'text-safe',
                          condition === 'warning' && 'text-warn',
                          condition === 'danger' && 'text-danger',
                          condition === 'unknown' && 'text-ink-muted',
                        )}
                      >
                         {t(condition === 'safe' ? 'Safe' : condition === 'warning' ? 'Warning' : condition === 'danger' ? 'Danger' : 'No data')}
                      </p>
                       <p className="mt-0.5 max-w-lg text-xs text-ink-muted">{t(workspace.condition.reason)}</p>
                    </div>
                  </div>
                  <div className="mt-4 grid grid-cols-3 gap-1.5">
                    {(['safe', 'warning', 'danger'] as const).map((state) => (
                      <div
                        key={state}
                        className={cn(
                          'rounded border px-2 py-1.5 text-center font-mono text-[9px] uppercase tracking-label',
                          state === 'safe' && (condition === 'safe' ? 'border-safe/40 bg-safe/10 text-safe' : 'border-border text-ink-faint'),
                          state === 'warning' && (condition === 'warning' ? 'border-warn/40 bg-warn/10 text-warn' : 'border-border text-ink-faint'),
                          state === 'danger' && (condition === 'danger' ? 'border-danger/40 bg-danger/10 text-danger' : 'border-border text-ink-faint'),
                        )}
                      >
                         {t(state === 'safe' ? 'Safe' : state === 'warning' ? 'Warning' : 'Danger')}
                      </div>
                    ))}
                  </div>
                </div>

                <div className="grid shrink-0 grid-cols-2 gap-3 sm:w-64">
                  <div className="rounded border border-border bg-surface-deep/40 p-3">
                     <p className="label-caps">{t('Active alerts')}</p>
                    <p className="mono-readout mt-1 text-xl font-semibold">{workspace.activeAlerts.length}</p>
                  </div>
                  <div className="rounded border border-border bg-surface-deep/40 p-3">
                     <p className="label-caps">{t('Devices offline')}</p>
                    <p className="mono-readout mt-1 text-xl font-semibold">{workspace.stats.offlineDevices}</p>
                  </div>
                  <div className="col-span-2 rounded border border-border bg-surface-deep/40 p-3">
                    <div className="flex items-center justify-between">
                       <p className="label-caps">{t('Last telemetry')}</p>
                      {lastReading ? <SourceBadge source={lastReading.source} /> : null}
                    </div>
                    <p className="mt-1 font-mono text-xs text-ink">
                        {workspace.stats.lastUpdate ? t(fmtRelative(workspace.stats.lastUpdate)) : t('No samples yet')}
                    </p>
                  </div>
                </div>
              </div>

              {workspace.facilities.length > 0 ? (
                <div className="mt-5 flex flex-wrap gap-2 border-t border-border pt-4">
                  {workspace.facilities.map((facility) => (
                    <Link
                      key={facility.id}
                      to={`/app/facilities/${facility.id}`}
                      className="inline-flex items-center gap-2 rounded border border-border bg-white/[0.02] px-2.5 py-1.5 text-[10px] text-ink-muted transition-colors hover:border-border-strong hover:text-ink"
                    >
                      <StatusDot
                        tone={
                          facility.condition === 'safe'
                            ? 'safe'
                            : facility.condition === 'warning'
                              ? 'warning'
                              : facility.condition === 'danger'
                                ? 'danger'
                                : 'muted'
                        }
                      />
                      {t(facility.name)}
                      <span className="font-mono text-ink-faint">{facility.deviceCount}</span>
                    </Link>
                  ))}
                </div>
              ) : null}
            </CardContent>
          </Card>

          {/* LIVE CHART */}
          <Card>
            <CardHeader className="flex-row items-start justify-between gap-3">
              <div>
                 <CardTitle>{t('Gas readings over time')}</CardTitle>
                <p className="mt-1 text-2xs text-ink-faint">
                    {t('Raw ADC series')} · {selectedDevice ? t(selectedDevice.name) : t('No device selected')}
                </p>
              </div>
              <div className="flex items-center gap-2">
                {lastReading ? <SourceBadge source={lastReading.source} /> : null}
                <Select value={selectedDeviceId ?? undefined} onValueChange={setSelectedDeviceId}>
                  <SelectTrigger className="w-[190px]">
                     <SelectValue placeholder={t('Select device')} />
                  </SelectTrigger>
                  <SelectContent>
                    {scopedDevices.map((device) => (
                      <SelectItem key={device.id} value={device.id}>
                        {t(device.name)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </CardHeader>
            <CardContent className="pt-2">
              {series.length === 0 ? (
                <EmptyState
                  compact
                  icon={Radio}
                   title="No readings for this device yet"
                   description="Start the demo simulator or wait for the next hardware sample. Charts never fabricate missing data."
                />
              ) : (
                <GasTrendChart
                  data={series}
                  warningAdc={selectedDevice?.thresholds.warningAdc}
                  dangerAdc={selectedDevice?.thresholds.dangerAdc}
                  height={250}
                />
              )}

              <div className="mt-4 grid grid-cols-2 gap-px overflow-hidden rounded border border-border bg-border sm:grid-cols-4">
                <div className="bg-surface px-3 py-2.5">
                   <p className="label-caps">{t('Raw ADC')}</p>
                  <p className="mono-readout mt-1 text-lg font-semibold">{fmtAdc(lastReading?.rawAdc ?? null)}</p>
                </div>
                <div className="bg-surface px-3 py-2.5">
                   <p className="label-caps">{t('Voltage')}</p>
                  <p className="mono-readout mt-1 text-lg font-semibold">{fmtVoltage(lastReading?.voltage ?? null)}</p>
                </div>
                <div className="bg-surface px-3 py-2.5">
                   <p className="label-caps">{t('Gas classification')}</p>
                  <div className="mt-1.5">
                    <ConditionBadge condition={lastReading?.status ?? 'unknown'} />
                  </div>
                </div>
                <div className="bg-surface px-3 py-2.5">
                   <p className="label-caps">{t('Last update')}</p>
                  <p className="mt-1 font-mono text-xs text-ink">
                    {lastReading ? fmtTime(lastReading.timestamp) : '—'}
                  </p>
                   <p className="text-[9px] text-ink-faint">{t(fmtRelative(lastReading?.timestamp))}</p>
                </div>
              </div>
              <div className="mt-3 flex items-center justify-between">
                <p className="text-[10px] text-ink-faint">
                     {selectedDevice?.calibration.status === 'calibrated'
                     ? t('Calibrated estimate available · thresholds {{warning}}/{{danger}} ADC', {
                         warning: selectedDevice.thresholds.warningAdc,
                         danger: selectedDevice.thresholds.dangerAdc,
                       })
                     : t('Raw sensor reading — not calibrated. ppm is intentionally not estimated.')}
                </p>
                <Button asChild variant="ghost" size="sm">
                  <Link to="/app/monitoring">
                     {t('Live view')} <ArrowRight />
                  </Link>
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* DEVICES */}
          <Card>
            <CardHeader className="flex-row items-center justify-between">
              <div>
                 <CardTitle>{t('Device status')}</CardTitle>
                 <p className="mt-1 text-2xs text-ink-faint">{t('Connection, freshness and gas state per registered node')}</p>
              </div>
              <Button asChild variant="ghost" size="sm">
                <Link to="/app/devices">
                   {t('All devices')} <ArrowRight />
                </Link>
              </Button>
            </CardHeader>
            <CardContent className="px-0 pb-0 pt-0">
              <DeviceTable devices={scopedDevices} />
            </CardContent>
          </Card>
        </div>

        {/* RIGHT COLUMN */}
        <div className="space-y-4">
          <Card>
            <CardHeader className="flex-row items-center justify-between">
              <div>
                 <CardTitle>{t('Active alerts')}</CardTitle>
                 <p className="mt-1 text-2xs text-ink-faint">{t('Requires operator action')}</p>
              </div>
              <Badge variant={activeAlerts.length ? 'warning' : 'safe'}>{activeAlerts.length}</Badge>
            </CardHeader>
            <CardContent className="px-0 pb-0 pt-0">
              {activeAlerts.length === 0 ? (
                <div className="px-4 py-8 text-center">
                  <CheckCircle2 className="mx-auto h-6 w-6 text-safe/70" />
                   <p className="mt-2 text-xs font-medium text-ink">{t('No active alerts')}</p>
                   <p className="mt-1 text-[10px] text-ink-faint">{t('All monitored conditions are within configured limits.')}</p>
                </div>
              ) : (
                activeAlerts.slice(0, 4).map((alert) => (
                  <AlertListRow
                    key={alert.id}
                    alert={alert}
                    device={workspace.devices.find((d) => d.id === alert.deviceId)}
                    dense
                  />
                ))
              )}
              <div className="border-t border-border p-2">
                <Link
                  to="/app/alerts"
                  className="flex items-center justify-center gap-1 rounded px-2 py-1.5 text-[10px] text-ink-muted hover:bg-white/5 hover:text-ink"
                >
                   {t('Open alert center')} <ArrowRight className="h-3 w-3" />
                </Link>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex-row items-center justify-between">
              <div>
                 <CardTitle>{t('Recent activity')}</CardTitle>
                 <p className="mt-1 text-2xs text-ink-faint">{t('Alerts, devices, commands and team events')}</p>
              </div>
              <History className="h-3.5 w-3.5 text-ink-faint" />
            </CardHeader>
            <CardContent className="px-0 pb-0 pt-0">
              {activity.length === 0 ? (
                 <p className="px-4 py-8 text-center text-xs text-ink-faint">{t('No activity recorded yet.')}</p>
              ) : (
                <div className="divide-y divide-border/60">
                  {activity.slice(0, 7).map((entry) => {
                    const Icon = ACTIVITY_ICONS[entry.category] ?? Activity
                    return (
                      <div key={entry.id} className="flex gap-2.5 px-4 py-2.5">
                        <span
                          className={cn(
                            'mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded border',
                            entry.severity === 'critical' && 'border-danger/30 bg-danger/10 text-danger',
                            entry.severity === 'warning' && 'border-warn/30 bg-warn/10 text-warn',
                            entry.severity === 'info' && 'border-border bg-white/[0.03] text-ink-muted',
                          )}
                        >
                          <Icon className="h-2.5 w-2.5" />
                        </span>
                        <div className="min-w-0">
                           <p className="line-clamp-2 text-[11px] leading-snug text-ink">{t(entry.message)}</p>
                          <p className="mt-0.5 text-[9px] text-ink-faint">
                              {t(entry.actorName)} · {t(fmtRelative(entry.at))}
                          </p>
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
              <div className="border-t border-border p-2">
                <Link
                  to="/app/history"
                  className="flex items-center justify-center gap-1 rounded px-2 py-1.5 text-[10px] text-ink-muted hover:bg-white/5 hover:text-ink"
                >
                   {t('View event history')} <ArrowRight className="h-3 w-3" />
                </Link>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
               <CardTitle>{t('System pipeline')}</CardTitle>
               <p className="mt-1 text-2xs text-ink-faint">{t('Cloud path status and data provenance')}</p>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {[
                {
                   label: mode === 'demo' ? 'MQTT transport (mock)' : 'MQTT bridge',
                   detail: mode === 'demo' ? 'In-memory topic bus' : 'Backend-mediated',
                  tone: 'accent' as const,
                },
                {
                  label: 'Telemetry ingestion',
                  detail: 'Schema + replay validation',
                  tone: 'safe' as const,
                },
                {
                  label: 'Safety engine',
                  detail: 'Threshold evaluation active',
                  tone: 'safe' as const,
                },
                {
                  label: mode === 'demo' ? 'Local persistence' : 'Supabase cloud',
                  detail: mode === 'demo' ? 'Browser storage, cross-tab sync' : 'Postgres + Realtime',
                  tone: mode === 'disconnected' ? ('danger' as const) : ('safe' as const),
                },
              ].map((row) => (
                <div key={row.label} className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <StatusDot tone={row.tone} pulse={row.tone === 'accent'} />
                   <span className="text-[11px] text-ink">{t(row.label)}</span>
                  </div>
                   <span className="text-right font-mono text-[9px] text-ink-faint">{t(row.detail)}</span>
                </div>
              ))}
              <div className="mt-3 flex items-start gap-2 rounded border border-border bg-surface-deep/40 p-2.5">
                <ShieldAlert className="mt-0.5 h-3 w-3 shrink-0 text-warn" />
                <p className="text-[9px] leading-relaxed text-ink-faint">
                   {t('Device-local alarm logic is independent. Cloud loss does not disable the ESP32 buzzer, relay or interlock.')}
                </p>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}
