import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  Download,
  FileWarning,
  Filter,
  History as HistoryIcon,
  Search,
  ShieldAlert,
  Terminal,
  UserRound,
  WifiOff,
} from 'lucide-react'
import { PageHeader } from '@/components/domain/PageHeader'
import { EmptyState } from '@/components/domain/EmptyState'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { useActivity, useCommands, useWorkspace } from '@/hooks/useWorkspace'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { COMMAND_DEFINITIONS } from '@/lib/constants'
import { fmtDateTime, fmtRelative } from '@/lib/format'
import { downloadBlob } from '@/lib/utils'
import type { ActivityLog, Alert, DeviceCommand, Incident } from '@/lib/types'
import { cn } from '@/lib/utils'
import { useLanguage } from '@/providers/LanguageProvider'

type EventKind = 'alert' | 'incident' | 'command' | 'activity'
type TimelineEvent = {
  id: string
  at: string
  kind: EventKind
  title: string
  detail: string
  actor: string
  severity: 'info' | 'warning' | 'critical'
  href?: string
  meta: string
}

const KIND_LABEL: Record<EventKind, string> = {
  alert: 'Alerts',
  incident: 'Incidents',
  command: 'Commands',
  activity: 'Activity',
}

function fromAlert(alert: Alert, deviceName: string): TimelineEvent {
  return {
    id: `alert_${alert.id}`,
    at: alert.createdAt,
    kind: 'alert',
    title: alert.title,
    detail: alert.message,
    actor: alert.resolvedBy ?? alert.acknowledgedBy ?? 'Safety engine',
    severity: alert.severity,
    href: `/app/alerts?alert=${alert.id}`,
    meta: `${alert.status} · ${deviceName}`,
  }
}

function fromIncident(incident: Incident, deviceName: string): TimelineEvent {
  return {
    id: `incident_${incident.id}`,
    at: incident.openedAt,
    kind: 'incident',
    title: `${incident.reference} · ${incident.title}`,
    detail: incident.summary,
    actor: incident.ownerName ?? 'Safety workflow',
    severity: incident.severity === 'critical' ? 'critical' : 'warning',
    href: `/app/incidents/${incident.id}`,
    meta: `${incident.status} · ${deviceName}`,
  }
}

function fromCommand(command: DeviceCommand, deviceName: string): TimelineEvent {
  return {
    id: `command_${command.id}`,
    at: command.timestamp,
    kind: 'command',
    title: COMMAND_DEFINITIONS[command.command]?.label ?? command.command,
    detail: `${command.value} · ${command.status}`,
    actor: command.requestedByName,
    severity: command.status === 'failed' || command.status === 'timed_out' ? 'warning' : 'info',
    href: `/app/devices/${command.deviceId}`,
    meta: `${command.status} · ${deviceName}`,
  }
}

function fromActivity(entry: ActivityLog): TimelineEvent {
  return {
    id: `activity_${entry.id}`,
    at: entry.at,
    kind: 'activity',
    title: entry.message,
    detail: entry.detail,
    actor: entry.actorName,
    severity: entry.severity,
    meta: entry.category,
  }
}

export default function HistoryPage() {
  const { t } = useLanguage()
  useDocumentTitle(t('Event history'))
  const workspace = useWorkspace()
  const { data: activity = [] } = useActivity(200)
  const { data: commands = [] } = useCommands()
  const [kind, setKind] = useState<'all' | EventKind>('all')
  const [severity, setSeverity] = useState('all')
  const [search, setSearch] = useState('')
  const [period, setPeriod] = useState('30')

  const events = useMemo(() => {
     const deviceName = (id: string | null) => workspace.devices.find((device) => device.id === id)?.name ?? t('Unknown device')
    const all: TimelineEvent[] = [
      ...workspace.alerts.map((alert) => fromAlert(alert, deviceName(alert.deviceId))),
      ...workspace.incidents.map((incident) => fromIncident(incident, deviceName(incident.deviceId))),
      ...commands.map((command) => fromCommand(command, deviceName(command.deviceId))),
      ...activity.map(fromActivity),
    ]
    const from = Date.now() - Number(period) * 86_400_000
    const term = search.trim().toLowerCase()
    return all
      .filter((event) => new Date(event.at).getTime() >= from)
      .filter((event) => kind === 'all' || event.kind === kind)
      .filter((event) => severity === 'all' || event.severity === severity)
      .filter((event) => {
        if (!term) return true
        return `${event.title} ${event.detail} ${event.actor} ${event.meta}`.toLowerCase().includes(term)
      })
      .sort((a, b) => b.at.localeCompare(a.at))
  }, [workspace.alerts, workspace.devices, workspace.incidents, commands, activity, period, kind, severity, search, t])

  const stats = useMemo(
    () => ({
      total: events.length,
      alerts: events.filter((event) => event.kind === 'alert').length,
      incidents: events.filter((event) => event.kind === 'incident').length,
      commands: events.filter((event) => event.kind === 'command').length,
    }),
    [events],
  )

  const exportCsv = () => {
    const header = 'timestamp,type,severity,title,detail,actor,meta,link\n'
    const rows = events
      .map((event) =>
        [event.at, event.kind, event.severity, event.title, event.detail, event.actor, event.meta, event.href ?? '']
          .map((cell) => `"${String(cell).replace(/"/g, '""')}"`)
          .join(','),
      )
      .join('\n')
    downloadBlob(header + rows, `industrax-event-history-${new Date().toISOString().slice(0, 10)}.csv`, 'text/csv;charset=utf-8')
  }

  const iconFor = (event: TimelineEvent) => {
    if (event.kind === 'command') return Terminal
    if (event.kind === 'incident') return FileWarning
    if (event.kind === 'activity') return event.severity === 'critical' ? ShieldAlert : UserRound
    if (event.meta.includes('offline') || event.meta.includes('stale')) return WifiOff
    return event.severity === 'critical' ? ShieldAlert : AlertTriangle
  }

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="Safety"
        title="Event history"
        description="A unified audit view of alerts, incidents, commands, device activity and operator actions."
        actions={
          <Button variant="secondary" size="sm" onClick={exportCsv} disabled={events.length === 0}>
            <Download /> Export CSV
          </Button>
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: 'Events in view', value: stats.total, icon: HistoryIcon, tone: 'text-ink' },
          { label: 'Alert events', value: stats.alerts, icon: AlertTriangle, tone: 'text-warn' },
          { label: 'Incidents', value: stats.incidents, icon: FileWarning, tone: 'text-danger' },
          { label: 'Commands', value: stats.commands, icon: Terminal, tone: 'text-accent' },
        ].map((item) => (
          <div key={item.label} className="rounded-md border border-border bg-surface px-3 py-2.5">
            <div className="flex items-center gap-1.5">
              <item.icon className={cn('h-3.5 w-3.5', item.tone)} />
               <p className="label-caps">{t(item.label)}</p>
            </div>
            <p className={cn('mono-readout mt-1 text-lg font-semibold', item.tone)}>{item.value}</p>
          </div>
        ))}
      </div>

      <Card>
        <CardContent className="p-3">
          <div className="flex flex-col gap-2 lg:flex-row lg:items-center">
            <div className="relative flex-1">
              <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-faint" />
              <Input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                 placeholder={t('Search event, device, actor or detail…')}
                className="pl-8"
              />
            </div>
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-3 lg:w-auto">
              <Select value={kind} onValueChange={(value) => setKind(value as 'all' | EventKind)}>
                <SelectTrigger className="lg:w-[145px]">
                  <Filter className="mr-1 h-3.5 w-3.5 text-ink-faint" />
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All event types</SelectItem>
                  {Object.entries(KIND_LABEL).map(([value, label]) => (
                    <SelectItem key={value} value={value}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={severity} onValueChange={setSeverity}>
                <SelectTrigger className="lg:w-[130px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Any severity</SelectItem>
                  <SelectItem value="critical">Critical</SelectItem>
                  <SelectItem value="warning">Warning</SelectItem>
                  <SelectItem value="info">Info</SelectItem>
                </SelectContent>
              </Select>
              <Select value={period} onValueChange={setPeriod}>
                <SelectTrigger className="lg:w-[130px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="1">Last 24 hours</SelectItem>
                  <SelectItem value="7">Last 7 days</SelectItem>
                  <SelectItem value="30">Last 30 days</SelectItem>
                  <SelectItem value="365">Last year</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex-row items-center justify-between border-b border-border py-3">
          <div className="flex items-center gap-2">
            <Activity className="h-3.5 w-3.5 text-ink-faint" />
            <CardTitle>Chronological record</CardTitle>
          </div>
           <span className="text-[10px] text-ink-faint">{events.length} {t('matching events')}</span>
        </CardHeader>
        <CardContent className="p-0">
          {events.length === 0 ? (
            <EmptyState
              icon={CheckCircle2}
              title="No events match these filters"
              description="Try a broader date range or clear the search and severity filters."
            />
          ) : (
            <div className="divide-y divide-border/60">
              {events.map((event) => {
                const Icon = iconFor(event)
                const content = (
                  <>
                    <span
                      className={cn(
                        'mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded border',
                        event.severity === 'critical'
                          ? 'border-danger/30 bg-danger/10 text-danger'
                          : event.severity === 'warning'
                            ? 'border-warn/30 bg-warn/10 text-warn'
                            : 'border-border bg-white/[0.03] text-ink-muted',
                      )}
                    >
                      <Icon className="h-3.5 w-3.5" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-1.5">
                         <span className="text-xs font-medium text-ink">{t(event.title)}</span>
                        <Badge variant={event.kind === 'incident' ? 'danger' : event.kind === 'alert' ? 'warning' : 'muted'}>
                          {KIND_LABEL[event.kind]}
                        </Badge>
                      </span>
                       <span className="mt-1 block text-[10px] leading-relaxed text-ink-muted">{t(event.detail)}</span>
                      <span className="mt-1.5 flex flex-wrap gap-x-2 gap-y-1 text-[9px] text-ink-faint">
                         <span>{t(event.actor)}</span>
                        <span>·</span>
                         <span>{t(event.meta)}</span>
                        <span>·</span>
                         <span>{t(fmtRelative(event.at))}</span>
                      </span>
                    </span>
                    <span className="hidden shrink-0 text-right sm:block">
                      <span className="block font-mono text-[10px] text-ink-faint">{fmtDateTime(event.at)}</span>
                      {event.href ? <ArrowUpRight className="ml-auto mt-1 h-3.5 w-3.5 text-ink-faint" /> : null}
                    </span>
                  </>
                )
                return event.href ? (
                  <Link
                    key={event.id}
                    to={event.href}
                    className="flex items-start gap-3 px-4 py-3 transition-colors hover:bg-white/[0.025]"
                  >
                    {content}
                  </Link>
                ) : (
                  <div key={event.id} className="flex items-start gap-3 px-4 py-3">
                    {content}
                  </div>
                )
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
