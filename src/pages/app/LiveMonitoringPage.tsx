import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Building2,
  CircleSlash,
  Cpu,
  Gauge,
  Radio,
  RefreshCw,
  ShieldAlert,
  Thermometer,
  WifiOff,
} from 'lucide-react'
import { PageHeader } from '@/components/domain/PageHeader'
import { DemoStatusStrip } from '@/components/domain/DemoStatusStrip'
import {
  CalibrationBadge,
  ConditionBadge,
  DeviceStatusBadge,
  SourceBadge,
  StatusDot,
} from '@/components/domain/StatusBadge'
import { EmptyState } from '@/components/domain/EmptyState'
import { GasTrendChart } from '@/components/charts/Charts'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { useReadings, useSystemMode, useWorkspace } from '@/hooks/useWorkspace'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { buildSeries } from '@/lib/analytics'
import { getSensorHealth } from '@/lib/safety'
import { fmtAdc, fmtRelative, fmtTime, fmtVoltage } from '@/lib/format'
import type { DeviceWithFacility } from '@/lib/types'
import { cn } from '@/lib/utils'
import { useLanguage } from '@/providers/LanguageProvider'

function ThresholdBar({ device }: { device: DeviceWithFacility }) {
  const { t } = useLanguage()
  const reading = device.latestReading
  if (!reading) {
    return <div className="h-1.5 w-full rounded-full bg-white/[0.06]" />
  }
  const pct = Math.min(100, (reading.rawAdc / 4095) * 100)
  const warnPct = Math.min(100, (device.thresholds.warningAdc / 4095) * 100)
  const dangerPct = Math.min(100, (device.thresholds.dangerAdc / 4095) * 100)
  return (
    <div className="relative">
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.06]">
        <div
          className={cn(
            'h-full rounded-full transition-all',
            reading.status === 'danger'
              ? 'bg-danger'
              : reading.status === 'warning'
                ? 'bg-warn'
                : 'bg-safe',
          )}
          style={{ width: `${pct}%` }}
        />
      </div>
      <span
        className="absolute -top-0.5 h-2.5 w-px bg-warn/80"
        style={{ left: `${warnPct}%` }}
         title={t('Warning {{value}} ADC', { value: fmtAdc(device.thresholds.warningAdc) })}
      />
      <span
        className="absolute -top-0.5 h-2.5 w-px bg-danger/90"
        style={{ left: `${dangerPct}%` }}
         title={t('Danger {{value}} ADC', { value: fmtAdc(device.thresholds.dangerAdc) })}
      />
    </div>
  )
}

function DeviceLiveCard({
  device,
  active,
  onSelect,
}: {
  device: DeviceWithFacility
  active: boolean
  onSelect: () => void
}) {
  const { t } = useLanguage()
  const reading = device.latestReading
  const stale = device.status !== 'online'
  return (
    <button
      type="button"
      onClick={onSelect}
      className={cn(
        'group relative overflow-hidden rounded-lg border bg-surface p-4 text-left transition-colors',
        active ? 'border-accent/50 ring-1 ring-accent/20' : 'border-border hover:border-border-strong',
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
           <p className="truncate text-xs font-semibold text-ink group-hover:text-accent">{t(device.name)}</p>
          <p className="mt-0.5 truncate font-mono text-[10px] text-ink-faint">
             {device.deviceId} · {device.facilityName ? t(device.facilityName) : t('Unassigned')}
          </p>
        </div>
        <DeviceStatusBadge status={device.status} />
      </div>

      <div className="mt-3 flex items-end justify-between gap-2">
        <div>
           <p className="label-caps">{t('Raw ADC')}</p>
          <p
            className={cn(
              'mono-readout mt-1 text-2xl font-semibold leading-none',
              reading?.status === 'danger' && 'text-danger',
              reading?.status === 'warning' && 'text-warn',
              !reading && 'text-ink-faint',
            )}
          >
            {fmtAdc(reading?.rawAdc ?? null)}
          </p>
        </div>
        <div className="text-right">
           <p className="label-caps">{t('Voltage')}</p>
          <p className="mt-1 font-mono text-xs text-ink-muted">{fmtVoltage(reading?.voltage ?? null)}</p>
           <p className="mt-1 text-[9px] text-ink-faint">{t(fmtRelative(reading?.timestamp))}</p>
        </div>
      </div>

      <div className="mt-3">
        <ThresholdBar device={device} />
        <div className="mt-1 flex items-center justify-between font-mono text-[9px] text-ink-faint">
          <span>0</span>
          <span className="text-warn/80">W {fmtAdc(device.thresholds.warningAdc)}</span>
          <span className="text-danger/80">D {fmtAdc(device.thresholds.dangerAdc)}</span>
          <span>4095</span>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-1.5">
        <ConditionBadge condition={reading?.status ?? 'unknown'} />
        <CalibrationBadge status={device.calibration.status} />
        {reading ? <SourceBadge source={reading.source} /> : null}
        {stale ? (
          <Badge variant="muted">
            {device.status === 'offline' ? <WifiOff className="h-3 w-3" /> : <CircleSlash className="h-3 w-3" />}
             {device.status === 'offline' ? t('No heartbeat') : t('Stale')}
          </Badge>
        ) : null}
      </div>
    </button>
  )
}

export default function LiveMonitoringPage() {
  const { t } = useLanguage()
  useDocumentTitle(t('Live monitoring'))
  const workspace = useWorkspace()
  const { mode } = useSystemMode()
  const queryClient = useQueryClient()
  const [facilityId, setFacilityId] = useState('all')
  const [selectedId, setSelectedId] = useState<string | null>(null)

  const scopedDevices = useMemo(
    () => (facilityId === 'all' ? workspace.devices : workspace.devices.filter((d) => d.facilityId === facilityId)),
    [workspace.devices, facilityId],
  )

  useEffect(() => {
    if (scopedDevices.length === 0) {
      setSelectedId(null)
      return
    }
    if (!selectedId || !scopedDevices.some((d) => d.id === selectedId)) {
      setSelectedId((scopedDevices.find((d) => d.status === 'online') ?? scopedDevices[0]).id)
    }
  }, [scopedDevices, selectedId])

  const selected = scopedDevices.find((d) => d.id === selectedId) ?? null
  const { data: readings = [] } = useReadings({ deviceId: selectedId ?? undefined, limit: 320 })
  const series = useMemo(() => buildSeries(readings, 'minute').slice(-140), [readings])

  const counts = useMemo(() => {
    const online = scopedDevices.filter((d) => d.status === 'online').length
    const warnings = scopedDevices.filter((d) => d.latestReading?.status === 'warning').length
    const danger = scopedDevices.filter((d) => d.latestReading?.status === 'danger').length
    const stale = scopedDevices.filter(
      (d) => d.status === 'degraded' || (d.latestReading && d.status !== 'online'),
    ).length
    const values = scopedDevices
      .map((d) => d.latestReading?.rawAdc)
      .filter((v): v is number => typeof v === 'number')
    return {
      online,
      warnings,
      danger,
      stale,
      avg: values.length ? Math.round(values.reduce((a, b) => a + b, 0) / values.length) : null,
    }
  }, [scopedDevices])

  const health = selected ? getSensorHealth(selected, selected.latestReading, workspace.settings) : null
  const latest = selected?.latestReading ?? null

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="Operations"
        title="Live monitoring"
        description="Raw sensor telemetry, device freshness and gas state across the plant. Charts never fabricate missing samples."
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
            <Badge variant={mode === 'demo' ? 'warning' : mode === 'live' ? 'safe' : 'danger'}>
              <StatusDot tone={mode === 'demo' ? 'warning' : mode === 'live' ? 'safe' : 'danger'} pulse />
               {mode === 'demo' ? t('Simulated feed') : mode === 'live' ? t('Live feed') : t('Disconnected')}
            </Badge>
          </>
        }
      />

      <DemoStatusStrip />

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
        {[
          { label: 'In scope', value: scopedDevices.length, tone: 'text-ink', icon: Cpu },
          { label: 'Online', value: counts.online, tone: 'text-safe', icon: Activity },
          { label: 'Gas warning', value: counts.warnings, tone: 'text-warn', icon: AlertTriangle },
          { label: 'Gas danger', value: counts.danger, tone: 'text-danger', icon: ShieldAlert },
          { label: 'Avg raw ADC', value: fmtAdc(counts.avg), tone: 'text-accent', icon: Gauge },
        ].map((item) => (
          <div key={item.label} className="rounded-md border border-border bg-surface px-3 py-2.5">
            <div className="flex items-center gap-1.5">
              <item.icon className={cn('h-3 w-3', item.tone)} />
               <p className="label-caps">{t(item.label)}</p>
            </div>
            <p className={cn('mono-readout mt-1 text-lg font-semibold', item.tone)}>{item.value}</p>
          </div>
        ))}
      </div>

      {scopedDevices.length === 0 ? (
        <EmptyState
          icon={Radio}
          title="No devices in this scope"
          description="Register a device or select another facility. The simulator only publishes for registered devices."
          action={
            <Button asChild>
               <Link to="/app/devices">{t('Register device')}</Link>
            </Button>
          }
        />
      ) : (
        <div className="grid gap-4 xl:grid-cols-[1fr_430px]">
          <div className="grid gap-3 sm:grid-cols-2">
            {scopedDevices.map((device) => (
              <DeviceLiveCard
                key={device.id}
                device={device}
                active={device.id === selectedId}
                onSelect={() => setSelectedId(device.id)}
              />
            ))}
          </div>

          <div className="space-y-4 xl:sticky xl:top-[72px] xl:self-start">
            <Card>
              <CardHeader className="flex-row items-start justify-between gap-2">
                <div className="min-w-0">
                   <CardTitle className="truncate">{selected ? t(selected.name) : t('Select a device')}</CardTitle>
                  <p className="mt-1 font-mono text-[10px] text-ink-faint">
                      {selected?.deviceId} · {selected?.location ? t(selected.location) : t('No location recorded')}
                  </p>
                </div>
                {selected ? <DeviceStatusBadge status={selected.status} /> : null}
              </CardHeader>
              <CardContent className="space-y-3 pt-2">
                {selected ? (
                  <>
                    <div className="grid grid-cols-2 gap-px overflow-hidden rounded border border-border bg-border">
                      <div className="bg-surface px-3 py-2.5">
                         <p className="label-caps">{t('Raw ADC')}</p>
                        <p
                          className={cn(
                            'mono-readout mt-1 text-xl font-semibold',
                            latest?.status === 'danger' && 'text-danger',
                            latest?.status === 'warning' && 'text-warn',
                          )}
                        >
                          {fmtAdc(latest?.rawAdc ?? null)}
                        </p>
                      </div>
                      <div className="bg-surface px-3 py-2.5">
                         <p className="label-caps">{t('Voltage')}</p>
                        <p className="mono-readout mt-1 text-xl font-semibold">
                          {fmtVoltage(latest?.voltage ?? null)}
                        </p>
                      </div>
                      <div className="bg-surface px-3 py-2.5">
                         <p className="label-caps">{t('Estimated ppm')}</p>
                        <p className="mt-1 font-mono text-xs text-ink-muted">
                          {latest?.estimatedPpm !== null && latest?.estimatedPpm !== undefined
                            ? `${latest.estimatedPpm} ppm`
                             : t('Not calibrated')}
                        </p>
                      </div>
                      <div className="bg-surface px-3 py-2.5">
                         <p className="label-caps">{t('Last sample')}</p>
                        <p className="mt-1 font-mono text-xs text-ink-muted">
                          {latest ? fmtTime(latest.timestamp) : '—'}
                        </p>
                         <p className="text-[9px] text-ink-faint">{t(fmtRelative(latest?.timestamp))}</p>
                      </div>
                    </div>

                    {latest && latest.calibrationStatus !== 'calibrated' ? (
                      <div className="rounded border border-warn/25 bg-warn/[0.06] px-3 py-2">
                        <p className="text-[10px] font-medium uppercase tracking-label text-warn">
                           {t('Raw Sensor Reading — Not Calibrated')}
                        </p>
                        <p className="mt-0.5 text-[10px] leading-relaxed text-ink-faint">
                           {t('ppm is intentionally not estimated. Calibrate against a reference instrument for this installation before using concentration values.')}
                        </p>
                      </div>
                    ) : null}

                    <div className="flex items-center justify-between">
                      <ConditionBadge condition={latest?.status ?? 'unknown'} />
                      <SourceBadge source={latest?.source ?? selected.source} />
                    </div>

                    {series.length > 0 ? (
                      <GasTrendChart
                        data={series}
                        warningAdc={selected.thresholds.warningAdc}
                        dangerAdc={selected.thresholds.dangerAdc}
                        height={210}
                      />
                    ) : (
                      <EmptyState
                        compact
                        icon={Radio}
                        title="No samples yet"
                        description="Start the simulator or wait for hardware telemetry."
                      />
                    )}

                    <div className="rounded border border-border bg-surface-deep/40 p-3">
                      <div className="flex items-center justify-between">
                         <p className="label-caps">{t('Sensor health')}</p>
                        <Badge
                          variant={
                            health?.state === 'healthy'
                              ? 'safe'
                              : health?.state === 'fault' || health?.state === 'offline'
                                ? 'danger'
                                : 'warning'
                          }
                        >
                           {health ? t(health.label) : t('Unknown')}
                        </Badge>
                      </div>
                       <p className="mt-1.5 text-[10px] leading-relaxed text-ink-faint">{health ? t(health.detail) : null}</p>
                    </div>

                    <div className="grid grid-cols-2 gap-2 text-[10px] text-ink-faint">
                      <div className="flex items-center gap-1.5">
                        <Thermometer className="h-3 w-3" />
                        {latest?.temperature !== null && latest?.temperature !== undefined
                          ? `${latest.temperature} °C`
                           : t('No temperature')}
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Gauge className="h-3 w-3" />
                         {t('Interval {{seconds}}s', { seconds: selected.sampleIntervalSeconds })}
                      </div>
                    </div>

                    <div className="flex gap-2">
                      <Button asChild variant="secondary" className="flex-1" size="sm">
                        <Link to={`/app/devices/${selected.id}`}>
                           {t('Device detail')} <ArrowRight />
                        </Link>
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                         aria-label={t('Refresh readings')}
                        onClick={() => {
                          void queryClient.invalidateQueries({ queryKey: ['latest-readings'] })
                          void queryClient.invalidateQueries({ queryKey: ['readings'] })
                        }}
                      >
                        <RefreshCw />
                      </Button>
                    </div>
                  </>
                ) : (
                   <p className="py-10 text-center text-xs text-ink-faint">{t('Select a device card to inspect it.')}</p>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      )}
    </div>
  )
}
