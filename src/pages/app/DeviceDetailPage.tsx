import { useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Calendar,
  CheckCircle2,
  CircuitBoard,
  Cpu,
  Download,
  FlaskConical,
  Gauge,
  Info,
  MapPin,
  Pencil,
  Radio,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
  Wifi,
} from 'lucide-react'
import { PageHeader } from '@/components/domain/PageHeader'
import {
  CalibrationBadge,
  ConditionBadge,
  DeviceStatusBadge,
  SourceBadge,
  StatusDot,
} from '@/components/domain/StatusBadge'
import { EmptyState } from '@/components/domain/EmptyState'
import { GasTrendChart } from '@/components/charts/Charts'
import { DeviceFormDialog } from '@/components/domain/DeviceFormDialog'
import { CalibrationDialog } from '@/components/domain/CalibrationDialog'
import { CommandPanel } from '@/components/domain/CommandPanel'
import { AlertActionDialog } from '@/components/domain/AlertActionDialog'
import { ConfirmDialog } from '@/components/domain/ConfirmDialog'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  useDeviceModel,
  useHeartbeats,
  usePermissions,
  useReadings,
} from '@/hooks/useWorkspace'
import { useAuth } from '@/providers/AuthProvider'
import { useToast } from '@/providers/ToastProvider'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { repository } from '@/iot'
import { recordActivity } from '@/lib/audit'
import { buildSeries, summarizeReadings } from '@/lib/analytics'
import { getSensorHealth } from '@/lib/safety'
import { fmtAdc, fmtDateTime, fmtRelative, fmtTime, fmtVoltage } from '@/lib/format'
import { downloadBlob } from '@/lib/utils'
import type { Alert, SensorReading } from '@/lib/types'
import { cn } from '@/lib/utils'
import { useLanguage } from '@/providers/LanguageProvider'

const PERIODS = [
  { label: '1 hour', hours: 1, bucket: 'minute' as const },
  { label: '6 hours', hours: 6, bucket: 'minute' as const },
  { label: '24 hours', hours: 24, bucket: 'hour' as const },
  { label: '7 days', hours: 168, bucket: 'hour' as const },
]

export default function DeviceDetailPage() {
  const { t } = useLanguage()
  const { id } = useParams<{ id: string }>()
  const { device, facilities, settings, activeAlerts, incidents, isLoading } = useDeviceModel(id)
  const { can } = usePermissions()
  const { profile } = useAuth()
  const { toast } = useToast()
  const navigate = useNavigate()
  const queryClient = useQueryClient()

  const [period, setPeriod] = useState(PERIODS[1])
  const [editOpen, setEditOpen] = useState(false)
  const [calibrationOpen, setCalibrationOpen] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [clearCalibrationOpen, setClearCalibrationOpen] = useState(false)
  const [alertAction, setAlertAction] = useState<{ alert: Alert; action: 'acknowledge' | 'resolve' } | null>(null)

  const { data: rawReadings = [] } = useReadings({
    deviceId: device?.id,
    limit: 1200,
    order: 'desc',
    enabled: Boolean(device),
  })
  const { data: heartbeats = [] } = useHeartbeats(device?.id, 30)

  const readings = useMemo(
    () => [...rawReadings].sort((a, b) => a.timestamp.localeCompare(b.timestamp)),
    [rawReadings],
  )

  const periodReadings = useMemo(() => {
    const from = Date.now() - period.hours * 3_600_000
    return readings.filter((reading) => new Date(reading.timestamp).getTime() >= from)
  }, [readings, period])

  const series = useMemo(() => buildSeries(periodReadings, period.bucket), [periodReadings, period])
  const summary = useMemo(() => summarizeReadings(periodReadings), [periodReadings])
  const latest = device?.latestReading ?? null
  const health = device ? getSensorHealth(device, latest, settings) : null
  const deviceAlerts = device ? activeAlerts.filter((alert) => alert.deviceId === device.id) : []
  const deviceIncidents = device ? incidents.filter((incident) => incident.deviceId === device.id) : []
  const canManage = can('device.manage')

  const clearCalibration = useMutation({
    mutationFn: async () => {
      if (!device || !profile?.organizationId) throw new Error('No device selected.')
      const updated = await repository.updateDevice(device.id, {
        calibration: {
          status: 'uncalibrated',
          cleanAirAdc: null,
          referencePpm: null,
          referenceAdc: null,
          slope: null,
          calibratedAt: null,
          calibratedBy: null,
          notes: null,
        },
      })
      await recordActivity({
        organizationId: profile.organizationId,
        actor: profile,
        category: 'device',
        message: `Calibration cleared — ${updated.name}`,
        detail: 'Device returned to raw-only reporting. ppm estimates are disabled.',
        severity: 'warning',
      })
      return updated
    },
    onSuccess: () => {
      toast({
         title: t('Calibration cleared'),
         description: t('The device now reports raw ADC only. No ppm estimate will be shown.'),
        variant: 'warning',
      })
      void queryClient.invalidateQueries({ queryKey: ['devices'] })
      setClearCalibrationOpen(false)
    },
    onError: (error) =>
      toast({
         title: t('Unable to clear calibration'),
         description: error instanceof Error ? t(error.message) : t('Unexpected error.'),
        variant: 'danger',
      }),
  })

  const remove = useMutation({
    mutationFn: async () => {
      if (!device || !profile?.organizationId) throw new Error('No device selected.')
      await repository.deleteDevice(device.id)
      await recordActivity({
        organizationId: profile.organizationId,
        actor: profile,
        category: 'device',
        message: `Device removed — ${device.name}`,
        detail: `${device.deviceId} and its stored telemetry were deleted.`,
        severity: 'warning',
      })
    },
    onSuccess: () => {
       toast({ title: t('Device removed'), variant: 'success' })
      void queryClient.invalidateQueries({ queryKey: ['devices'] })
      navigate('/app/devices')
    },
    onError: (error) =>
      toast({
         title: t('Unable to remove device'),
         description: error instanceof Error ? t(error.message) : t('Unexpected error.'),
        variant: 'danger',
      }),
  })

  const exportCsv = () => {
    if (!device) return
    const header = 'timestamp,device_id,raw_adc,voltage,estimated_ppm,status,calibration,source\n'
    const rows = readings
      .map((reading) =>
        [
          reading.timestamp,
          device.deviceId,
          reading.rawAdc,
          reading.voltage,
          reading.estimatedPpm ?? '',
          reading.status,
          reading.calibrationStatus,
          reading.source,
        ]
          .map((cell) => `"${String(cell).replace(/"/g, '""')}"`)
          .join(','),
      )
      .join('\n')
    downloadBlob(
      header + rows,
      `industrax-${device.deviceId}-telemetry-${new Date().toISOString().slice(0, 10)}.csv`,
      'text/csv;charset=utf-8',
    )
  }

  if (isLoading) {
    return <p className="py-20 text-center text-xs text-ink-faint">{t('Loading device…')}</p>
  }

  if (!device) {
    return (
      <div className="space-y-4">
        <PageHeader title="Device not found" description="This device does not exist in your organization, or it was removed." />
        <EmptyState
          icon={Cpu}
          title="No matching device"
          description="Check the device ID or return to device management."
          action={
            <Button asChild variant="secondary">
              <Link to="/app/devices">
                 <ArrowLeft /> {t('Back to devices')}
              </Link>
            </Button>
          }
        />
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <Link
        to="/app/devices"
        className="inline-flex items-center gap-1.5 text-[10px] text-ink-faint transition-colors hover:text-ink"
      >
         <ArrowLeft className="h-3 w-3" /> {t('Device management')}
      </Link>

      <PageHeader
          eyebrow={device.facilityName ? t(device.facilityName) : t('Unassigned facility')}
         title={t(device.name)}
         description={`${device.deviceId} · ${device.hardwareType} · ${device.sensorType} · ${t('firmware')} ${device.firmwareVersion}`}
        actions={
          <>
            <Badge variant="outline" className="font-mono normal-case tracking-normal">
                {device.location ? t(device.location) : t('No location')}
            </Badge>
            <DeviceStatusBadge status={device.status} />
            {canManage ? (
              <>
                <Button variant="secondary" size="sm" onClick={() => setCalibrationOpen(true)}>
                       <FlaskConical /> {t('Calibrate')}
                </Button>
                <Button size="sm" onClick={() => setEditOpen(true)}>
                  <Pencil /> Edit
                </Button>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                   <Button variant="ghost" size="icon" aria-label={t('More device actions')}>
                      <SlidersHorizontal />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem onClick={() => setCalibrationOpen(true)}>
                      <FlaskConical /> Record calibration
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => setClearCalibrationOpen(true)}>
                      <ShieldAlert /> Clear calibration
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem className="text-danger focus:text-danger" onClick={() => setDeleteOpen(true)}>
                      <Trash2 /> Delete device
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </>
            ) : null}
          </>
        }
      />

      {latest && latest.calibrationStatus !== 'calibrated' ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-warn/25 bg-warn/[0.055] px-3.5 py-2.5">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-warn" />
           <p className="text-[11px] font-medium text-warn">{t('Raw Sensor Reading — Not Calibrated')}</p>
          </div>
          <p className="text-[10px] text-ink-faint">
             {t('ppm estimation is disabled. Record a reference calibration to enable indicative concentration.')}
          </p>
        </div>
      ) : null}

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
        {[
          {
            label: 'Raw ADC',
            value: fmtAdc(latest?.rawAdc ?? null),
             hint: latest ? t(fmtRelative(latest.timestamp)) : t('no sample'),
            tone:
              latest?.status === 'danger'
                ? 'text-danger'
                : latest?.status === 'warning'
                  ? 'text-warn'
                  : 'text-ink',
          },
           { label: 'Voltage', value: fmtVoltage(latest?.voltage ?? null), hint: '0–3.3 V', tone: 'text-ink' },
          {
            label: 'Estimated ppm',
            value: latest?.estimatedPpm !== null && latest?.estimatedPpm !== undefined ? `${latest.estimatedPpm}` : '—',
             hint: latest?.calibrationStatus === 'calibrated' ? t('indicative') : t('not calibrated'),
            tone: latest?.estimatedPpm !== null && latest?.estimatedPpm !== undefined ? 'text-accent' : 'text-ink-faint',
          },
           { label: 'Gas state', value: <ConditionBadge condition={latest?.status ?? 'unknown'} />, hint: t('threshold evaluation'), tone: '' },
           { label: 'Sample interval', value: `${device.sampleIntervalSeconds}s`, hint: t('device configured'), tone: 'text-ink' },
            { label: 'Last heartbeat', value: t(fmtRelative(device.lastHeartbeat)), hint: device.lastHeartbeat ? fmtTime(device.lastHeartbeat) : t('never'), tone: 'text-ink' },
        ].map((item) => (
          <div key={item.label} className="rounded-md border border-border bg-surface px-3 py-2.5">
             <p className="label-caps">{t(item.label)}</p>
            <div className={cn('mono-readout mt-1.5 text-lg font-semibold', item.tone)}>{item.value}</div>
            <p className="mt-0.5 text-[9px] text-ink-faint">{item.hint}</p>
          </div>
        ))}
      </div>

      <Tabs defaultValue="overview">
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="telemetry">Telemetry</TabsTrigger>
          <TabsTrigger value="commands">Commands</TabsTrigger>
          <TabsTrigger value="configuration">Configuration</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-4">
          <div className="grid gap-4 xl:grid-cols-3">
            <Card className="xl:col-span-2">
              <CardHeader className="flex-row items-start justify-between gap-3">
                <div>
                  <CardTitle>Raw ADC trend</CardTitle>
                  <p className="mt-1 text-2xs text-ink-faint">
                     {summary.count} {t('samples')} · {t(period.label)} · {t('thresholds')} {fmtAdc(device.thresholds.warningAdc)} /{' '}
                    {fmtAdc(device.thresholds.dangerAdc)} ADC
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-1">
                  {PERIODS.map((entry) => (
                    <button
                      key={entry.label}
                      type="button"
                      onClick={() => setPeriod(entry)}
                      className={cn(
                        'rounded border px-2 py-1 text-[10px] transition-colors',
                        entry.label === period.label
                          ? 'border-accent/40 bg-accent/10 text-accent'
                          : 'border-border text-ink-faint hover:text-ink',
                      )}
                    >
                       {t(entry.label)}
                    </button>
                  ))}
                </div>
              </CardHeader>
              <CardContent className="pt-1">
                {series.length > 0 ? (
                  <GasTrendChart
                    data={series}
                    warningAdc={device.thresholds.warningAdc}
                    dangerAdc={device.thresholds.dangerAdc}
                    height={300}
                  />
                ) : (
                  <EmptyState
                    compact
                    icon={Radio}
                    title="No samples in this period"
                    description="The chart is not filled with invented data. Start the simulator or wait for hardware telemetry."
                  />
                )}
                <div className="mt-3 grid grid-cols-2 gap-px overflow-hidden rounded border border-border bg-border sm:grid-cols-4">
                  {[
                    ['Minimum', fmtAdc(summary.min)],
                    ['Average', fmtAdc(summary.avg)],
                    ['Maximum', fmtAdc(summary.max)],
                     ['Calibrated ppm avg', summary.ppmAvg !== null ? `${summary.ppmAvg} ppm` : t('Not calibrated')],
                  ].map(([label, value]) => (
                    <div key={label} className="bg-surface px-3 py-2.5">
                       <p className="label-caps">{t(label)}</p>
                      <p className="mono-readout mt-1 text-sm font-semibold">{value}</p>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            <div className="space-y-4">
              <Card>
                <CardHeader>
                  <CardTitle>Sensor health</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="flex items-center justify-between">
                    <Badge
                      variant={
                        health?.state === 'healthy'
                          ? 'safe'
                          : health?.state === 'offline' || health?.state === 'fault'
                            ? 'danger'
                            : 'warning'
                      }
                    >
                      <StatusDot
                        tone={
                          health?.state === 'healthy'
                            ? 'safe'
                            : health?.state === 'offline' || health?.state === 'fault'
                              ? 'danger'
                              : 'warning'
                        }
                      />
                       {health ? t(health.label) : t('Unknown')}
                    </Badge>
                    <CalibrationBadge status={device.calibration.status} />
                  </div>
                   <p className="text-[11px] leading-relaxed text-ink-muted">{health ? t(health.detail) : null}</p>
                  <div className="space-y-1.5 border-t border-border pt-3 text-[10px]">
                    <div className="flex justify-between">
                       <span className="text-ink-faint">{t('Connection')}</span>
                       <span className="font-mono text-ink">{t(device.status)}</span>
                    </div>
                    <div className="flex justify-between">
                       <span className="text-ink-faint">{t('Last heartbeat')}</span>
                       <span className="font-mono text-ink">{t(fmtRelative(device.lastHeartbeat))}</span>
                    </div>
                    <div className="flex justify-between">
                       <span className="text-ink-faint">{t('Last reading')}</span>
                       <span className="font-mono text-ink">{t(fmtRelative(device.lastReadingAt))}</span>
                    </div>
                    <div className="flex justify-between">
                       <span className="text-ink-faint">{t('Freshness limit')}</span>
                      <span className="font-mono text-ink">{settings.staleAfterSeconds}s</span>
                    </div>
                  </div>
                  <div className="rounded border border-border bg-surface-deep/40 p-2.5">
                    <div className="flex items-start gap-2">
                      <ShieldCheck className="mt-0.5 h-3 w-3 shrink-0 text-accent" />
                      <p className="text-[9px] leading-relaxed text-ink-faint">
                         {t('Local buzzer and relay logic run on the device. Cloud loss does not disable them.')}
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="flex-row items-center justify-between">
                  <CardTitle>Active alerts</CardTitle>
                  <Badge variant={deviceAlerts.length ? 'warning' : 'safe'}>{deviceAlerts.length}</Badge>
                </CardHeader>
                <CardContent className="space-y-2 px-0 pb-0">
                  {deviceAlerts.length === 0 ? (
                     <p className="px-4 pb-4 text-[11px] text-ink-faint">{t('No open alerts for this device.')}</p>
                  ) : (
                    deviceAlerts.map((alert) => (
                      <div key={alert.id} className="border-t border-border/60 px-4 py-2.5">
                        <div className="flex items-start justify-between gap-2">
                           <p className="text-[11px] font-medium leading-snug text-ink">{t(alert.title)}</p>
                          <ConditionBadge condition={alert.severity === 'critical' ? 'danger' : 'warning'} />
                        </div>
                        <p className="mt-1 text-[9px] text-ink-faint">
                           {t(fmtRelative(alert.createdAt))} · {t(alert.status)}
                        </p>
                        {can('alert.acknowledge') ? (
                          <div className="mt-1.5 flex gap-1.5">
                            {alert.status === 'new' ? (
                              <Button
                                size="sm"
                                variant="secondary"
                                className="h-6 px-2 text-[10px]"
                                onClick={() => setAlertAction({ alert, action: 'acknowledge' })}
                              >
                                 {t('Acknowledge')}
                              </Button>
                            ) : null}
                            {can('alert.resolve') ? (
                              <Button
                                size="sm"
                                variant="ghost"
                                className="h-6 px-2 text-[10px]"
                                onClick={() => setAlertAction({ alert, action: 'resolve' })}
                              >
                                 {t('Resolve')}
                              </Button>
                            ) : null}
                          </div>
                        ) : null}
                      </div>
                    ))
                  )}
                </CardContent>
              </Card>
            </div>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Device information</CardTitle>
              </CardHeader>
              <CardContent className="grid grid-cols-2 gap-x-4 gap-y-3 text-[11px]">
                {[
                  ['Hardware', device.hardwareType],
                  ['Sensor', device.sensorType],
                  ['Firmware', device.firmwareVersion],
                  ['Installation', fmtDateTime(device.installationDate)],
                    ['Facility', device.facilityName ? t(device.facilityName) : t('Unassigned')],
                    ['Location', device.location ? t(device.location) : t('Not recorded')],
                   ['Data source', device.source === 'demo' ? t('DEMO simulator') : t('Hardware')],
                  ['Registered', fmtDateTime(device.createdAt)],
                ].map(([label, value]) => (
                  <div key={label}>
                     <p className="label-caps">{t(label)}</p>
                    <p className="mt-0.5 text-ink">{value}</p>
                  </div>
                ))}
                <div className="col-span-2 border-t border-border pt-3">
                   <p className="label-caps">{t('Description')}</p>
                    <p className="mt-1 leading-relaxed text-ink-muted">
                      {device.description ? t(device.description) : t('No description recorded.')}
                    </p>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex-row items-center justify-between">
                <CardTitle>Heartbeat history</CardTitle>
                <Badge variant="muted">{heartbeats.length}</Badge>
              </CardHeader>
              <CardContent className="px-0 pb-0 pt-0">
                {heartbeats.length === 0 ? (
                   <p className="px-4 py-8 text-center text-xs text-ink-faint">{t('No heartbeats recorded.')}</p>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Received</TableHead>
                        <TableHead>RSSI</TableHead>
                        <TableHead>Uptime</TableHead>
                        <TableHead>Source</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {heartbeats.slice(0, 8).map((heartbeat) => (
                        <TableRow key={heartbeat.id}>
                          <TableCell className="font-mono text-[10px]">{fmtDateTime(heartbeat.at)}</TableCell>
                          <TableCell className="font-mono text-[10px]">
                            {heartbeat.rssi !== null ? `${heartbeat.rssi} dBm` : '—'}
                          </TableCell>
                          <TableCell className="font-mono text-[10px]">
                            {heartbeat.uptimeSeconds !== null
                              ? `${Math.round(heartbeat.uptimeSeconds / 3600)}h`
                              : '—'}
                          </TableCell>
                          <TableCell>
                            <SourceBadge source={heartbeat.source} />
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>
          </div>

          {deviceIncidents.length > 0 ? (
            <Card>
              <CardHeader>
                <CardTitle>Incident history</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {deviceIncidents.map((incident) => (
                  <Link
                    key={incident.id}
                    to={`/app/incidents/${incident.id}`}
                    className="flex items-center justify-between gap-3 rounded border border-border bg-surface-deep/30 px-3 py-2 transition-colors hover:border-border-strong"
                  >
                    <div>
                      <p className="text-[11px] font-medium text-ink">
                         {incident.reference} · {t(incident.title)}
                      </p>
                      <p className="mt-0.5 text-[9px] text-ink-faint">
                          {t(incident.status)} · {t('opened')} {t(fmtRelative(incident.openedAt))}
                      </p>
                    </div>
                    <ArrowRight className="h-3.5 w-3.5 text-ink-faint" />
                  </Link>
                ))}
              </CardContent>
            </Card>
          ) : null}
        </TabsContent>

        <TabsContent value="telemetry">
          <Card>
            <CardHeader className="flex-row items-center justify-between">
              <div>
                <CardTitle>Telemetry records</CardTitle>
                   <p className="mt-1 text-2xs text-ink-faint">
                   {readings.length} {t('stored samples')} · {t('raw ADC is authoritative')}
                </p>
              </div>
              <Button variant="secondary" size="sm" onClick={exportCsv} disabled={readings.length === 0}>
                <Download /> Export CSV
              </Button>
            </CardHeader>
            <CardContent className="px-0 pb-0 pt-0">
              {readings.length === 0 ? (
                <EmptyState compact icon={Radio} title="No telemetry stored" description="Samples appear after ingestion." />
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                         <TableHead>Timestamp</TableHead>
                         <TableHead>Raw ADC</TableHead>
                         <TableHead>Voltage</TableHead>
                         <TableHead>Estimated ppm</TableHead>
                         <TableHead>State</TableHead>
                         <TableHead>Calibration</TableHead>
                         <TableHead>Source</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {[...readings].reverse().slice(0, 100).map((reading: SensorReading) => (
                      <TableRow key={reading.id}>
                        <TableCell className="font-mono text-[10px]">{fmtDateTime(reading.timestamp)}</TableCell>
                        <TableCell
                          className={cn(
                            'font-mono text-xs',
                            reading.status === 'danger' && 'text-danger',
                            reading.status === 'warning' && 'text-warn',
                          )}
                        >
                          {fmtAdc(reading.rawAdc)}
                        </TableCell>
                        <TableCell className="font-mono text-[10px]">{fmtVoltage(reading.voltage)}</TableCell>
                        <TableCell className="font-mono text-[10px]">
                           {reading.estimatedPpm !== null ? `${reading.estimatedPpm} ppm` : t('Not calibrated')}
                        </TableCell>
                        <TableCell>
                          <ConditionBadge condition={reading.status} />
                        </TableCell>
                        <TableCell>
                          <CalibrationBadge status={reading.calibrationStatus} />
                        </TableCell>
                        <TableCell>
                          <SourceBadge source={reading.source} />
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="commands">
          <CommandPanel device={device} settings={settings} />
        </TabsContent>

        <TabsContent value="configuration" className="space-y-4">
          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader className="flex-row items-center justify-between">
                <div>
                  <CardTitle>Thresholds</CardTitle>
                   <p className="mt-1 text-2xs text-ink-faint">{t('Per-installation raw ADC limits')}</p>
                </div>
                {canManage ? (
                  <Button variant="secondary" size="sm" onClick={() => setEditOpen(true)}>
                    <Pencil /> Edit
                  </Button>
                ) : null}
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded border border-warn/25 bg-warn/[0.06] p-3">
                     <p className="label-caps text-warn">{t('Warning')}</p>
                    <p className="mono-readout mt-1 text-xl font-semibold text-warn">
                      {fmtAdc(device.thresholds.warningAdc)}
                    </p>
                     <p className="text-[9px] text-ink-faint">{t('raw ADC')}</p>
                  </div>
                  <div className="rounded border border-danger/25 bg-danger/[0.06] p-3">
                     <p className="label-caps text-danger">{t('Danger')}</p>
                    <p className="mono-readout mt-1 text-xl font-semibold text-danger">
                      {fmtAdc(device.thresholds.dangerAdc)}
                    </p>
                     <p className="text-[9px] text-ink-faint">{t('raw ADC')}</p>
                  </div>
                </div>
                <div className="rounded border border-border bg-surface-deep/40 p-3">
                  <div className="flex items-start gap-2">
                    <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent" />
                    <p className="text-[10px] leading-relaxed text-ink-faint">
                       {t('Thresholds are not universal safety limits. Configure them with a risk assessment for this installation and validate against the local alarm setpoints.')}
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex-row items-center justify-between">
                <div>
                  <CardTitle>Calibration</CardTitle>
                   <p className="mt-1 text-2xs text-ink-faint">{t('Single-point linear approximation')}</p>
                </div>
                <CalibrationBadge status={device.calibration.status} />
              </CardHeader>
              <CardContent className="space-y-3">
                {device.calibration.status === 'calibrated' ? (
                  <>
                    <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-[11px]">
                      {[
                         ['Clean-air ADC', fmtAdc(device.calibration.cleanAirAdc)],
                         ['Reference ADC', fmtAdc(device.calibration.referenceAdc)],
                         ['Reference ppm', device.calibration.referencePpm !== null ? `${device.calibration.referencePpm} ppm` : '—'],
                         ['Slope', device.calibration.slope !== null ? device.calibration.slope.toFixed(4) : '—'],
                         ['Calibrated by', device.calibration.calibratedBy ?? '—'],
                         ['Calibrated at', fmtDateTime(device.calibration.calibratedAt)],
                      ].map(([label, value]) => (
                        <div key={label}>
                           <p className="label-caps">{t(label)}</p>
                          <p className="mt-0.5 font-mono text-[10px] text-ink">{value}</p>
                        </div>
                      ))}
                    </div>
                    {device.calibration.notes ? (
                      <p className="rounded border border-border bg-surface-deep/40 p-2.5 text-[10px] leading-relaxed text-ink-muted">
                        {device.calibration.notes}
                      </p>
                    ) : null}
                  </>
                ) : (
                  <div className="rounded border border-warn/25 bg-warn/[0.06] p-3">
                     <p className="text-[11px] font-medium text-warn">{t('Raw Sensor Reading — Not Calibrated')}</p>
                    <p className="mt-1 text-[10px] leading-relaxed text-ink-faint">
                       {t('The device has no valid reference calibration. Estimated concentration is intentionally suppressed rather than fabricated.')}
                    </p>
                  </div>
                )}
                {canManage ? (
                  <div className="flex gap-2">
                    <Button size="sm" onClick={() => setCalibrationOpen(true)}>
                       <FlaskConical /> {device.calibration.status === 'calibrated' ? t('Recalibrate') : t('Record calibration')}
                    </Button>
                    {device.calibration.status === 'calibrated' ? (
                      <Button size="sm" variant="ghost" onClick={() => setClearCalibrationOpen(true)}>
                         {t('Clear')}
                      </Button>
                    ) : null}
                  </div>
                ) : null}
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Actuator state</CardTitle>
                 <p className="mt-1 text-2xs text-ink-faint">
                 {t('Last confirmed state reported by the device — not an optimistic UI toggle.')}
              </p>
            </CardHeader>
            <CardContent className="grid gap-3 sm:grid-cols-2">
              <div className="flex items-center justify-between rounded border border-border bg-surface-deep/40 px-3 py-2.5">
                <div className="flex items-center gap-2">
                  <Activity className="h-3.5 w-3.5 text-ink-faint" />
                  <div>
                     <p className="text-[11px] text-ink">{t('Auxiliary fan')}</p>
                     <p className="text-[9px] text-ink-faint">{t('Non-safety circulation')}</p>
                  </div>
                </div>
                <Badge variant={device.actuatorState.auxiliaryFan === 'ON' ? 'safe' : 'muted'}>
                  {device.actuatorState.auxiliaryFan}
                </Badge>
              </div>
              <div className="flex items-center justify-between rounded border border-border bg-surface-deep/40 px-3 py-2.5">
                <div className="flex items-center gap-2">
                  <CircuitBoard className="h-3.5 w-3.5 text-ink-faint" />
                  <div>
                     <p className="text-[11px] text-ink">{t('Status LED')}</p>
                     <p className="text-[9px] text-ink-faint">{t('Enclosure identification')}</p>
                  </div>
                </div>
                <Badge variant={device.actuatorState.statusLed === 'ON' ? 'default' : 'muted'}>
                  {device.actuatorState.statusLed}
                </Badge>
              </div>
            </CardContent>
          </Card>

          {canManage ? (
            <Card className="border-danger/25">
              <CardHeader>
                <CardTitle className="text-danger">Danger zone</CardTitle>
              </CardHeader>
              <CardContent className="flex flex-wrap items-center justify-between gap-3">
                <div>
                   <p className="text-[11px] font-medium text-ink">{t('Delete this device')}</p>
                  <p className="mt-0.5 text-[10px] text-ink-faint">
                     {t('Removes telemetry, alerts and commands. This does not affect hardware safety logic.')}
                  </p>
                </div>
                <Button variant="destructive" size="sm" onClick={() => setDeleteOpen(true)}>
                   <Trash2 /> {t('Delete device')}
                </Button>
              </CardContent>
            </Card>
          ) : null}
        </TabsContent>
      </Tabs>

      <DeviceFormDialog
        open={editOpen}
        onOpenChange={setEditOpen}
        device={device}
        facilities={facilities}
      />
      <CalibrationDialog open={calibrationOpen} onOpenChange={setCalibrationOpen} device={device} />
      <AlertActionDialog
        alert={alertAction?.alert ?? null}
        action={alertAction?.action ?? 'acknowledge'}
        open={Boolean(alertAction)}
        onOpenChange={(open) => {
          if (!open) setAlertAction(null)
        }}
      />
      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
         title={t('Delete {{name}}?', { name: device.name })}
         description={t('All stored telemetry, alerts and commands for this device are removed. This action cannot be undone.')}
         confirmLabel={t('Delete device')}
        tone="danger"
        pending={remove.isPending}
        onConfirm={() => remove.mutate()}
      />
      <ConfirmDialog
        open={clearCalibrationOpen}
        onOpenChange={setClearCalibrationOpen}
         title={t('Clear calibration?')}
         description={t('ppm estimation will be disabled and the device will report raw ADC only until a new calibration is recorded.')}
         confirmLabel={t('Clear calibration')}
        tone="warning"
        pending={clearCalibration.isPending}
        onConfirm={() => clearCalibration.mutate()}
      />
    </div>
  )
}
