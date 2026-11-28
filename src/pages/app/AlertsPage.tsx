import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  AlertTriangle,
  ArrowRight,
  BellRing,
  CheckCircle2,
  Download,
  Eye,
  Filter,
  Search,
  ShieldAlert,
  ShieldCheck,
  Siren,
  WifiOff,
} from 'lucide-react'
import { PageHeader } from '@/components/domain/PageHeader'
import { StatCard } from '@/components/domain/StatCard'
import {
  AlertStatusBadge,
  CalibrationBadge,
  ConditionBadge,
  SeverityBadge,
  SourceBadge,
} from '@/components/domain/StatusBadge'
import { EmptyState } from '@/components/domain/EmptyState'
import { AlertActionDialog } from '@/components/domain/AlertActionDialog'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { usePermissions, useWorkspace } from '@/hooks/useWorkspace'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { ALERT_TYPE_LABEL } from '@/lib/constants'
import { fmtAdc, fmtDateTime, fmtRelative } from '@/lib/format'
import { downloadBlob } from '@/lib/utils'
import type { Alert, AlertStatus } from '@/lib/types'
import { cn } from '@/lib/utils'
import { useLanguage } from '@/providers/LanguageProvider'

type StatusFilter = 'active' | 'new' | 'acknowledged' | 'resolved' | 'all'

const STATUS_TABS: { key: StatusFilter; label: string }[] = [
  { key: 'active', label: 'Active' },
  { key: 'new', label: 'New' },
  { key: 'acknowledged', label: 'Acknowledged' },
  { key: 'resolved', label: 'Resolved' },
  { key: 'all', label: 'All' },
]

function alertMatchesStatus(alert: Alert, filter: StatusFilter) {
  if (filter === 'all') return true
  if (filter === 'active') return alert.status !== 'resolved'
  return alert.status === (filter as AlertStatus)
}

export default function AlertsPage() {
  const { t } = useLanguage()
  useDocumentTitle(t('Alert center'))
  const workspace = useWorkspace()
  const { can } = usePermissions()
  const [params, setParams] = useSearchParams()
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('active')
  const [severity, setSeverity] = useState('all')
  const [type, setType] = useState('all')
  const [facilityId, setFacilityId] = useState('all')
  const [search, setSearch] = useState('')
  const [action, setAction] = useState<{ alert: Alert; action: 'acknowledge' | 'resolve' } | null>(null)

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase()
    return workspace.alerts.filter((alert) => {
      if (!alertMatchesStatus(alert, statusFilter)) return false
      if (severity !== 'all' && alert.severity !== severity) return false
      if (type !== 'all' && alert.type !== type) return false
      if (facilityId !== 'all' && alert.facilityId !== facilityId) return false
      if (!term) return true
      const device = workspace.devices.find((entry) => entry.id === alert.deviceId)
      return (
        alert.title.toLowerCase().includes(term) ||
        alert.message.toLowerCase().includes(term) ||
        (device?.name ?? '').toLowerCase().includes(term) ||
        (device?.deviceId ?? '').toLowerCase().includes(term)
      )
    })
  }, [workspace.alerts, workspace.devices, statusFilter, severity, type, facilityId, search])

  const selectedId = params.get('alert')
  const selected = filtered.find((alert) => alert.id === selectedId) ?? filtered[0] ?? null
  const selectedDevice = selected ? workspace.devices.find((device) => device.id === selected.deviceId) ?? null : null
  const selectedIncident = selected
    ? workspace.incidents.find((incident) => incident.alertId === selected.id) ?? null
    : null

  const stats = useMemo(() => {
    const active = workspace.alerts.filter((alert) => alert.status !== 'resolved')
    const startOfToday = new Date()
    startOfToday.setHours(0, 0, 0, 0)
    return {
      new: active.filter((alert) => alert.status === 'new').length,
      acknowledged: active.filter((alert) => alert.status === 'acknowledged').length,
      critical: active.filter((alert) => alert.severity === 'critical').length,
      warning: active.filter((alert) => alert.severity === 'warning').length,
      resolvedToday: workspace.alerts.filter(
        (alert) => alert.resolvedAt && new Date(alert.resolvedAt).getTime() >= startOfToday.getTime(),
      ).length,
      monitoring: active.filter(
        (alert) => alert.type === 'device_offline' || alert.type === 'stale_data' || alert.type === 'sensor_fault',
      ).length,
    }
  }, [workspace.alerts])

  const exportCsv = () => {
    const header = 'created_at,type,severity,status,title,device,facility,reading_adc,threshold_adc,acknowledged_by,resolved_by\n'
    const rows = filtered
      .map((alert) => {
        const device = workspace.devices.find((entry) => entry.id === alert.deviceId)
        const facility = workspace.facilities.find((entry) => entry.id === alert.facilityId)
        return [
          alert.createdAt,
          alert.type,
          alert.severity,
          alert.status,
          alert.title,
          device?.deviceId ?? '',
          facility?.name ?? '',
          alert.readingValue ?? '',
          alert.thresholdValue ?? '',
          alert.acknowledgedBy ?? '',
          alert.resolvedBy ?? '',
        ]
          .map((cell) => `"${String(cell).replace(/"/g, '""')}"`)
          .join(',')
      })
      .join('\n')
    downloadBlob(
      header + rows,
      `industrax-alerts-${new Date().toISOString().slice(0, 10)}.csv`,
      'text/csv;charset=utf-8',
    )
  }

  const selectAlert = (alert: Alert) => {
    const next = new URLSearchParams(params)
    next.set('alert', alert.id)
    setParams(next, { replace: true })
  }

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="Safety"
        title="Alert center"
        description="Gas, stale-data, sensor-fault and connectivity alerts. Acknowledgment is not resolution, and falling readings never auto-close an incident."
        actions={
          <Button variant="secondary" size="sm" onClick={exportCsv}>
             <Download /> {t('Export CSV')}
          </Button>
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <StatCard label="New alerts" value={stats.new} icon={BellRing} tone={stats.new > 0 ? 'warning' : 'default'} hint="Unacknowledged" />
        <StatCard
          label="Critical"
          value={stats.critical}
          icon={Siren}
          tone={stats.critical > 0 ? 'danger' : 'default'}
          hint="Immediate attention"
        />
        <StatCard
          label="Warnings"
          value={stats.warning}
          icon={AlertTriangle}
          tone={stats.warning > 0 ? 'warning' : 'default'}
          hint="Active warning severity"
        />
        <StatCard label="Resolved today" value={stats.resolvedToday} icon={CheckCircle2} tone="safe" hint="Operator verified" />
        <StatCard
          label="Device health alerts"
          value={stats.monitoring}
          icon={WifiOff}
          hint="Offline · stale · fault"
        />
      </div>

      <Card>
        <CardContent className="p-3">
          <div className="flex flex-col gap-2 xl:flex-row xl:items-center xl:justify-between">
            <div className="flex flex-wrap gap-1">
              {STATUS_TABS.map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setStatusFilter(tab.key)}
                  className={cn(
                    'rounded border px-2.5 py-1.5 text-[11px] transition-colors',
                    statusFilter === tab.key
                      ? 'border-accent/40 bg-accent/10 text-accent'
                      : 'border-border text-ink-muted hover:text-ink',
                  )}
                >
                   {t(tab.label)}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 xl:w-auto">
              <div className="relative col-span-2 sm:col-span-1">
                <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-faint" />
                <Input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                   placeholder={t('Search alerts…')}
                  className="pl-8 xl:w-[190px]"
                   aria-label={t('Search alerts')}
                />
              </div>
              <Select value={severity} onValueChange={setSeverity}>
                <SelectTrigger className="xl:w-[130px]">
                   <SelectValue placeholder={t('Severity')} />
                </SelectTrigger>
                <SelectContent>
                   <SelectItem value="all">{t('Any severity')}</SelectItem>
                   <SelectItem value="critical">{t('Critical')}</SelectItem>
                   <SelectItem value="warning">{t('Warning')}</SelectItem>
                   <SelectItem value="info">{t('Info')}</SelectItem>
                </SelectContent>
              </Select>
              <Select value={type} onValueChange={setType}>
                <SelectTrigger className="xl:w-[150px]">
                   <SelectValue placeholder={t('Type')} />
                </SelectTrigger>
                <SelectContent>
                   <SelectItem value="all">{t('Any type')}</SelectItem>
                  {Object.entries(ALERT_TYPE_LABEL).map(([value, label]) => (
                    <SelectItem key={value} value={value}>
                       {t(label)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={facilityId} onValueChange={setFacilityId}>
                <SelectTrigger className="xl:w-[160px]">
                   <SelectValue placeholder={t('Facility')} />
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
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-4 xl:grid-cols-[1fr_480px]">
        <Card className="overflow-hidden">
          <CardHeader className="flex-row items-center justify-between border-b border-border py-3">
            <div className="flex items-center gap-2">
              <Filter className="h-3.5 w-3.5 text-ink-faint" />
             <CardTitle>{filtered.length} {t('alerts')}</CardTitle>
            </div>
             <span className="text-[10px] text-ink-faint">{t('Newest first')}</span>
          </CardHeader>
          <CardContent className="max-h-[720px] overflow-y-auto p-0">
            {filtered.length === 0 ? (
              <EmptyState
                icon={ShieldCheck}
                title="No alerts match these filters"
                description="Adjust the status, severity or facility filters. Resolved alerts remain available for audit."
              />
            ) : (
              filtered.map((alert) => {
                const device = workspace.devices.find((entry) => entry.id === alert.deviceId)
                const isActive = selected?.id === alert.id
                return (
                  <button
                    key={alert.id}
                    type="button"
                    onClick={() => selectAlert(alert)}
                    className={cn(
                      'flex w-full items-start gap-3 border-b border-border/60 px-4 py-3 text-left transition-colors last:border-0',
                      isActive ? 'bg-accent/[0.055]' : 'hover:bg-white/[0.025]',
                    )}
                  >
                    <span
                      className={cn(
                        'mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded border',
                        alert.severity === 'critical'
                          ? 'border-danger/30 bg-danger/10 text-danger'
                          : alert.severity === 'warning'
                            ? 'border-warn/30 bg-warn/10 text-warn'
                            : 'border-border bg-white/[0.03] text-ink-muted',
                      )}
                    >
                      {alert.severity === 'critical' ? (
                        <ShieldAlert className="h-3.5 w-3.5" />
                      ) : alert.type === 'device_offline' || alert.type === 'stale_data' ? (
                        <WifiOff className="h-3.5 w-3.5" />
                      ) : (
                        <AlertTriangle className="h-3.5 w-3.5" />
                      )}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-start justify-between gap-2">
                         <span className="line-clamp-1 text-xs font-medium text-ink">{t(alert.title)}</span>
                        <SeverityBadge severity={alert.severity} />
                      </span>
                      <span className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[10px] text-ink-faint">
                         <span>{t(ALERT_TYPE_LABEL[alert.type])}</span>
                        {device ? (
                          <>
                            <span className="text-border-strong">·</span>
                            <span className="truncate">{t(device.name)}</span>
                          </>
                        ) : null}
                        <span className="text-border-strong">·</span>
                         <span className="font-mono">{t(fmtRelative(alert.createdAt))}</span>
                      </span>
                      <span className="mt-1.5 flex items-center gap-1.5">
                        <AlertStatusBadge status={alert.status} />
                        {alert.readingValue !== null ? (
                          <Badge variant="muted" className="font-mono normal-case tracking-normal">
                            {fmtAdc(alert.readingValue)} ADC
                          </Badge>
                        ) : null}
                      </span>
                    </span>
                  </button>
                )
              })
            )}
          </CardContent>
        </Card>

        <div className="xl:sticky xl:top-[72px] xl:self-start">
          {selected ? (
            <Card>
              <CardHeader className="border-b border-border">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <SeverityBadge severity={selected.severity} />
                      <AlertStatusBadge status={selected.status} />
                      <SourceBadge source={selected.source === 'system' ? 'hardware' : selected.source} />
                    </div>
                     <CardTitle className="mt-2 leading-snug">{t(selected.title)}</CardTitle>
                    <p className="mt-1 text-[10px] text-ink-faint">
                       {t(ALERT_TYPE_LABEL[selected.type])} · {t('detected')} {fmtDateTime(selected.createdAt)}
                    </p>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-4 pt-4">
                 <p className="text-[11px] leading-relaxed text-ink-muted">{t(selected.message)}</p>

                <div className="grid grid-cols-2 gap-px overflow-hidden rounded border border-border bg-border">
                  <div className="bg-surface px-3 py-2.5">
                     <p className="label-caps">{t('Reading')}</p>
                    <p className="mono-readout mt-1 text-sm font-semibold">
                      {selected.readingValue !== null ? `${fmtAdc(selected.readingValue)} ADC` : '—'}
                    </p>
                  </div>
                  <div className="bg-surface px-3 py-2.5">
                     <p className="label-caps">{t('Threshold')}</p>
                    <p className="mono-readout mt-1 text-sm font-semibold">
                      {selected.thresholdValue !== null ? `${fmtAdc(selected.thresholdValue)} ADC` : '—'}
                    </p>
                  </div>
                  <div className="bg-surface px-3 py-2.5">
                     <p className="label-caps">{t('Device')}</p>
                    {selectedDevice ? (
                      <Link
                        to={`/app/devices/${selectedDevice.id}`}
                        className="mt-1 flex items-center gap-1 text-[10px] font-medium text-accent hover:underline"
                      >
                        {t(selectedDevice.name)} <ArrowRight className="h-2.5 w-2.5" />
                      </Link>
                    ) : (
                       <p className="mt-1 text-[10px] text-ink-faint">{t('Unassigned')}</p>
                    )}
                  </div>
                  <div className="bg-surface px-3 py-2.5">
                     <p className="label-caps">{t('Gas state now')}</p>
                    <div className="mt-1">
                      <ConditionBadge condition={selectedDevice?.latestReading?.status ?? 'unknown'} />
                    </div>
                  </div>
                </div>

                {selectedDevice ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <CalibrationBadge status={selectedDevice.calibration.status} />
                    <span className="text-[10px] text-ink-faint">
                      {selectedDevice.calibration.status === 'calibrated'
                         ? t('Calibrated estimate available')
                         : t('Raw Sensor Reading — Not Calibrated')}
                    </span>
                  </div>
                ) : null}

                <div className="flex flex-wrap gap-2">
                  {selected.status === 'new' && can('alert.acknowledge') ? (
                    <Button size="sm" onClick={() => setAction({ alert: selected, action: 'acknowledge' })}>
                       <Eye /> {t('Acknowledge')}
                    </Button>
                  ) : null}
                  {selected.status !== 'resolved' && can('alert.resolve') ? (
                    <Button
                      size="sm"
                      variant={selected.status === 'new' ? 'secondary' : 'default'}
                      onClick={() => setAction({ alert: selected, action: 'resolve' })}
                    >
                       <CheckCircle2 /> {t('Resolve')}
                    </Button>
                  ) : null}
                  {selectedIncident ? (
                    <Button asChild size="sm" variant="secondary">
                      <Link to={`/app/incidents/${selectedIncident.id}`}>
                         <ShieldAlert /> {t('Open incident')}
                      </Link>
                    </Button>
                  ) : null}
                  {selected.status === 'resolved' ? (
                    <Badge variant="safe" className="h-8 px-3">
                       <CheckCircle2 className="h-3 w-3" /> {t('Resolved by')} {selected.resolvedBy ?? t('operator')}
                    </Badge>
                  ) : null}
                </div>

                <div className="rounded border border-border bg-surface-deep/40 p-3 text-[10px]">
                  <div className="flex justify-between gap-3">
                     <span className="text-ink-faint">{t('Acknowledged')}</span>
                    <span className="text-right font-mono text-ink">
                       {selected.acknowledgedAt ? `${selected.acknowledgedBy} · ${fmtDateTime(selected.acknowledgedAt)}` : t('Not acknowledged')}
                    </span>
                  </div>
                  <div className="mt-1.5 flex justify-between gap-3">
                     <span className="text-ink-faint">{t('Resolved')}</span>
                    <span className="text-right font-mono text-ink">
                       {selected.resolvedAt ? `${selected.resolvedBy} · ${fmtDateTime(selected.resolvedAt)}` : t('Open')}
                    </span>
                  </div>
                </div>

                <div>
                  <div className="mb-2 flex items-center justify-between">
                     <p className="label-caps">{t('Operator notes')}</p>
                    <Badge variant="muted">{selected.notes.length}</Badge>
                  </div>
                  {selected.notes.length === 0 ? (
                    <p className="rounded border border-dashed border-border px-3 py-3 text-[10px] text-ink-faint">
                       {t('No notes recorded. Notes are added when acknowledging or resolving.')}
                    </p>
                  ) : (
                    <ol className="space-y-2.5">
                      {[...selected.notes]
                        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
                        .map((note) => (
                          <li key={note.id} className="rounded border border-border bg-surface-deep/40 p-2.5">
                             <p className="text-[10px] leading-relaxed text-ink-muted">{t(note.body)}</p>
                            <p className="mt-1 text-[9px] text-ink-faint">
                               {note.authorName} · {t(fmtRelative(note.createdAt))}
                            </p>
                          </li>
                        ))}
                    </ol>
                  )}
                </div>

                <div className="flex items-start gap-2 rounded border border-border bg-surface-deep/40 p-3">
                  <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent" />
                  <p className="text-[9px] leading-relaxed text-ink-faint">
                     {t('Resolution is an operator decision recorded in the audit trail. A reading returning to normal does not close this alert automatically.')}
                  </p>
                </div>
              </CardContent>
            </Card>
          ) : (
            <EmptyState
              icon={ShieldCheck}
              title="Select an alert"
              description="Choose an alert from the list to review readings, operator notes and resolution state."
            />
          )}
        </div>
      </div>

      <AlertActionDialog
        alert={action?.alert ?? null}
        action={action?.action ?? 'acknowledge'}
        open={Boolean(action)}
        onOpenChange={(open) => {
          if (!open) setAction(null)
        }}
      />
    </div>
  )
}
