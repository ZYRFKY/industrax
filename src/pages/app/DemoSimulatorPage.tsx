import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import {
  AlertTriangle,
  CheckCircle2,
  CirclePause,
  FlaskConical,
  Gauge,
  Play,
  Radio,
  RotateCcw,
  ShieldAlert,
  SlidersHorizontal,
  WifiOff,
} from 'lucide-react'
import { PageHeader } from '@/components/domain/PageHeader'
import { EmptyState } from '@/components/domain/EmptyState'
import { ConditionBadge, DeviceStatusBadge, SourceBadge, StatusDot } from '@/components/domain/StatusBadge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { usePermissions, useSimulatorSnapshot, useWorkspace } from '@/hooks/useWorkspace'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { isDemoMode, simulator } from '@/iot'
import { SIM_SCENARIO_LABEL, type SimScenario } from '@/iot/SensorSimulator'
import { fmtAdc, fmtDateTime, fmtRelative } from '@/lib/format'
import { cn } from '@/lib/utils'
import { useLanguage } from '@/providers/LanguageProvider'

const SCENARIOS: SimScenario[] = ['normal', 'rising', 'warning', 'danger', 'recovering', 'offline', 'stale']

export default function DemoSimulatorPage() {
  const { t } = useLanguage()
  useDocumentTitle(t('Demo simulator'))
  const workspace = useWorkspace()
  const snapshot = useSimulatorSnapshot()
  const { can } = usePermissions()

  const scenarioCounts = useMemo(
    () =>
      SCENARIOS.map((scenario) => ({
        scenario,
        count: workspace.devices.filter((device) => (snapshot.scenarios[device.id] ?? 'normal') === scenario).length,
      })).filter((entry) => entry.count > 0),
    [workspace.devices, snapshot.scenarios],
  )

  if (!isDemoMode) {
    return (
      <div className="space-y-4">
         <PageHeader title="Demo simulator unavailable" description="This workspace is configured for live Supabase data. The simulator is disabled to prevent mixing test and hardware telemetry." />
         <EmptyState icon={Radio} title="Live mode is active" description="Use the backend MQTT bridge and registered hardware devices for telemetry." action={<Button asChild variant="secondary"><Link to="/app/monitoring">Open live monitoring</Link></Button>} />
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="Administration"
        title="Demo simulator"
        description="Generate clearly labelled telemetry through the same MQTT validation, ingestion, threshold and alert pipeline planned for ESP32 hardware."
        actions={
          <Badge variant={snapshot.running ? 'warning' : 'muted'}>
            <StatusDot tone={snapshot.running ? 'warning' : 'muted'} pulse={snapshot.running} />
             {snapshot.running ? t('Publishing') : t('Paused')}
          </Badge>
        }
      />

      <div className="flex items-start gap-2 rounded-md border border-warn/25 bg-warn/[0.06] p-3.5">
        <FlaskConical className="mt-0.5 h-4 w-4 shrink-0 text-warn" />
        <p className="text-[11px] leading-relaxed text-ink-muted">
           <span className="font-semibold text-warn">{t('DEMO DATA ONLY.')}</span> {t('This simulator is not connected to physical sensors and must not be used for safety decisions. Local hardware alarms remain independent in a future live installation.')}
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <div className="rounded-md border border-border bg-surface px-3 py-2.5">
           <div className="flex items-center gap-1.5"><Gauge className="h-3.5 w-3.5 text-accent" /><p className="label-caps">{t('Ticks')}</p></div>
          <p className="mono-readout mt-1 text-lg font-semibold text-accent">{snapshot.tickCount}</p>
           <p className="mt-0.5 text-[9px] text-ink-faint">{t('Last')} {t(fmtRelative(snapshot.lastTick))}</p>
        </div>
        <div className="rounded-md border border-border bg-surface px-3 py-2.5">
           <div className="flex items-center gap-1.5"><Radio className="h-3.5 w-3.5 text-safe" /><p className="label-caps">{t('Devices')}</p></div>
          <p className="mono-readout mt-1 text-lg font-semibold text-safe">{workspace.devices.length}</p>
           <p className="mt-0.5 text-[9px] text-ink-faint">{t('Registered in scope')}</p>
        </div>
        <div className="rounded-md border border-border bg-surface px-3 py-2.5">
           <div className="flex items-center gap-1.5"><AlertTriangle className="h-3.5 w-3.5 text-warn" /><p className="label-caps">{t('Warnings')}</p></div>
          <p className="mono-readout mt-1 text-lg font-semibold text-warn">{workspace.activeAlerts.filter((alert) => alert.severity === 'warning').length}</p>
           <p className="mt-0.5 text-[9px] text-ink-faint">{t('Open alert records')}</p>
        </div>
        <div className="rounded-md border border-border bg-surface px-3 py-2.5">
           <div className="flex items-center gap-1.5"><ShieldAlert className="h-3.5 w-3.5 text-danger" /><p className="label-caps">{t('Critical')}</p></div>
          <p className="mono-readout mt-1 text-lg font-semibold text-danger">{workspace.activeAlerts.filter((alert) => alert.severity === 'critical').length}</p>
           <p className="mt-0.5 text-[9px] text-ink-faint">{t('Open alert records')}</p>
        </div>
        <div className="rounded-md border border-border bg-surface px-3 py-2.5">
           <div className="flex items-center gap-1.5"><SlidersHorizontal className="h-3.5 w-3.5 text-ink-faint" /><p className="label-caps">{t('Speed')}</p></div>
          <p className="mono-readout mt-1 text-lg font-semibold text-ink">{snapshot.speed}×</p>
           <p className="mt-0.5 text-[9px] text-ink-faint">{t('Publish interval multiplier')}</p>
        </div>
      </div>

      {can('simulator.control') ? (
        <Card>
          <CardHeader>
            <CardTitle>Simulation controls</CardTitle>
             <p className="mt-1 text-2xs text-ink-faint">{t('Controls persist locally and are shared across demo tabs with leader-election protection.')}</p>
          </CardHeader>
          <CardContent className="flex flex-wrap items-center gap-2">
            <Button onClick={() => (snapshot.running ? simulator.pause() : simulator.start())} variant={snapshot.running ? 'secondary' : 'default'}>
              {snapshot.running ? <CirclePause /> : <Play />}
               {snapshot.running ? t('Pause simulation') : t('Start simulation')}
            </Button>
            <Button variant="secondary" onClick={() => void simulator.resetSimulation()}>
               <RotateCcw /> {t('Reset scenarios')}
            </Button>
            <div className="ml-auto flex items-center gap-2">
               <span className="text-[10px] text-ink-faint">{t('Speed')}</span>
              <Select value={String(snapshot.speed)} onValueChange={(value) => simulator.setSpeed(Number(value) as 1 | 2 | 4)}>
                <SelectTrigger className="w-[90px]"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="1">1×</SelectItem>
                  <SelectItem value="2">2×</SelectItem>
                  <SelectItem value="4">4×</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </CardContent>
        </Card>
      ) : null}

      <div className="grid gap-4 xl:grid-cols-[1fr_380px]">
        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <div>
              <CardTitle>Device scenarios</CardTitle>
               <p className="mt-1 text-2xs text-ink-faint">{t('Changing a scenario immediately changes the next simulated publish.')}</p>
            </div>
             <Badge variant="muted">{scenarioCounts.length} {t('scenario types')}</Badge>
          </CardHeader>
          <CardContent className="p-0">
            {workspace.devices.length === 0 ? (
              <EmptyState compact icon={Radio} title="No registered devices" description="Register a device before selecting a simulated scenario." />
            ) : (
              <div className="divide-y divide-border/60">
                {workspace.devices.map((device) => {
                  const scenario = snapshot.scenarios[device.id] ?? 'normal'
                  const value = snapshot.values[device.id]
                  return (
                    <div key={device.id} className="flex flex-col gap-3 px-4 py-3.5 sm:flex-row sm:items-center">
                      <div className="flex min-w-0 flex-1 items-center gap-3">
                        <span className={cn('flex h-8 w-8 shrink-0 items-center justify-center rounded border', scenario === 'danger' ? 'border-danger/30 bg-danger/10 text-danger' : scenario === 'warning' ? 'border-warn/30 bg-warn/10 text-warn' : scenario === 'offline' ? 'border-border bg-white/[0.03] text-ink-faint' : 'border-accent/25 bg-accent/10 text-accent')}>
                          {scenario === 'offline' ? <WifiOff className="h-4 w-4" /> : scenario === 'danger' ? <ShieldAlert className="h-4 w-4" /> : <Radio className="h-4 w-4" />}
                        </span>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <Link to={`/app/devices/${device.id}`} className="truncate text-xs font-semibold text-ink hover:text-accent">{t(device.name)}</Link>
                            <SourceBadge source="demo" />
                          </div>
                           <p className="mt-0.5 font-mono text-[10px] text-ink-faint">{device.deviceId} · {fmtAdc(value)} ADC · {device.latestReading ? t(device.latestReading.status) : t('no current reading')}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 sm:w-[260px] sm:justify-end">
                        <ConditionBadge condition={device.latestReading?.status ?? 'unknown'} />
                        <Select value={scenario} onValueChange={(next) => simulator.setScenario(device.id, next as SimScenario)}>
                          <SelectTrigger className="w-[145px]"><SelectValue /></SelectTrigger>
                          <SelectContent>
                             {SCENARIOS.map((entry) => <SelectItem key={entry} value={entry}>{t(SIM_SCENARIO_LABEL[entry])}</SelectItem>)}
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Simulator log</CardTitle>
             <p className="mt-1 text-2xs text-ink-faint">{t('Latest control and transport events')}</p>
          </CardHeader>
          <CardContent className="max-h-[560px] overflow-y-auto p-0">
            {snapshot.log.length === 0 ? (
               <p className="px-4 py-8 text-center text-xs text-ink-faint">{t('No simulator events yet.')}</p>
            ) : (
              <ol className="divide-y divide-border/60">
                {snapshot.log.map((entry) => (
                  <li key={entry.id} className="flex gap-2.5 px-4 py-2.5">
                    <StatusDot tone={entry.level === 'error' ? 'danger' : entry.level === 'warn' ? 'warning' : 'accent'} className="mt-1" />
                    <div className="min-w-0">
                       <p className="text-[10px] leading-relaxed text-ink-muted">{t(entry.message)}</p>
                      <p className="mt-0.5 font-mono text-[9px] text-ink-faint">{fmtDateTime(entry.at)}</p>
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="flex items-start gap-2 rounded border border-border bg-surface-deep/40 p-3 text-[10px] leading-relaxed text-ink-faint">
        <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent" />
         <p>{t('Telemetry is persisted as')} <code className="font-mono text-ink-muted">source: demo</code> {t('and')} <code className="font-mono text-ink-muted">mode: demo</code>. {t('Hardware readings will use the same validation pipeline but remain visibly distinct.')}</p>
      </div>
    </div>
  )
}
