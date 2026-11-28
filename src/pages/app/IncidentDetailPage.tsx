import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  Clock3,
  FileWarning,
  MapPin,
  Save,
  ShieldAlert,
  UserRound,
} from 'lucide-react'
import { PageHeader } from '@/components/domain/PageHeader'
import { EmptyState } from '@/components/domain/EmptyState'
import { ConfirmDialog } from '@/components/domain/ConfirmDialog'
import { SeverityBadge, StatusDot } from '@/components/domain/StatusBadge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { useIncidentModel, useMembers, usePermissions } from '@/hooks/useWorkspace'
import { useAuth } from '@/providers/AuthProvider'
import { useToast } from '@/providers/ToastProvider'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { repository } from '@/iot'
import { recordActivity } from '@/lib/audit'
import { fmtAdc, fmtDateTime, fmtRelative } from '@/lib/format'
import type { IncidentStatus } from '@/lib/types'
import { cn } from '@/lib/utils'
import { useLanguage } from '@/providers/LanguageProvider'

const STATUS_LABEL: Record<IncidentStatus, string> = {
  open: 'Open',
  investigating: 'Investigating',
  resolved: 'Resolved',
}

export default function IncidentDetailPage() {
  const { t } = useLanguage()
  useDocumentTitle(t('Incident detail'))
  const { id } = useParams<{ id: string }>()
  const { incident, devices, facilities, alerts, isLoading } = useIncidentModel(id)
  const { data: members = [] } = useMembers()
  const { profile } = useAuth()
  const { can } = usePermissions()
  const { toast } = useToast()
  const queryClient = useQueryClient()
  const [status, setStatus] = useState<IncidentStatus>('open')
  const [ownerId, setOwnerId] = useState('unassigned')
  const [operatorNotes, setOperatorNotes] = useState('')
  const [rootCause, setRootCause] = useState('')
  const [correctiveAction, setCorrectiveAction] = useState('')
  const [resolveOpen, setResolveOpen] = useState(false)

  useEffect(() => {
    if (!incident) return
    setStatus(incident.status)
    setOwnerId(incident.ownerId ?? 'unassigned')
    setOperatorNotes(incident.operatorNotes)
    setRootCause(incident.rootCause)
    setCorrectiveAction(incident.correctiveAction)
  }, [incident])

  const device = incident ? devices.find((entry) => entry.id === incident.deviceId) : null
  const facility = incident ? facilities.find((entry) => entry.id === incident.facilityId) : null
  const alert = incident ? alerts.find((entry) => entry.id === incident.alertId) : null
  const owner = members.find((member) => member.userId === ownerId)
  const canManage = can('incident.manage')

  const save = useMutation({
    mutationFn: async (nextStatus: IncidentStatus = status) => {
       if (!incident || !profile) throw new Error(t('No incident selected.'))
      const now = new Date().toISOString()
      const nextOwner = ownerId === 'unassigned' ? null : members.find((member) => member.userId === ownerId)
      const changed = nextStatus !== incident.status
      const timeline = changed
        ? [
            ...incident.timeline,
            {
              id: `${incident.id}_${Date.now()}`,
              at: now,
              actor: profile.fullName,
               action: `Status changed to ${STATUS_LABEL[nextStatus]}`,
               detail:
                 nextStatus === 'resolved'
                    ? 'Incident closed after operator review. This does not auto-resolve the source alert.'
                    : 'Incident workflow updated for continued operator response.',
            },
          ]
        : incident.timeline
      const updated = await repository.updateIncident(incident.id, {
        status: nextStatus,
        ownerId: nextOwner?.userId ?? null,
        ownerName: nextOwner?.fullName ?? null,
        operatorNotes: operatorNotes.trim(),
        rootCause: rootCause.trim(),
        correctiveAction: correctiveAction.trim(),
        closedAt: nextStatus === 'resolved' ? incident.closedAt ?? now : null,
        timeline,
      })
      await recordActivity({
        organizationId: incident.organizationId,
        actor: profile,
        category: 'alert',
          message: changed
             ? `Incident ${nextStatus === 'resolved' ? 'resolved' : 'updated'} — ${incident.reference}`
             : `Incident notes updated — ${incident.reference}`,
          detail: `${updated.title}${nextOwner ? ` · owner ${nextOwner.fullName}` : ''}`,
        severity: nextStatus === 'resolved' ? 'info' : incident.severity === 'critical' ? 'critical' : 'warning',
      })
      return updated
    },
    onSuccess: (updated) => {
      setStatus(updated.status)
      toast({
         title: updated.status === 'resolved' ? t('Incident resolved') : t('Incident record saved'),
         description:
           updated.status === 'resolved'
             ? t('The resolution is recorded. The source alert remains a separate operator workflow.')
             : t('The incident timeline and audit trail were updated.'),
        variant: 'success',
      })
      void queryClient.invalidateQueries({ queryKey: ['incidents'] })
      void queryClient.invalidateQueries({ queryKey: ['activity'] })
      setResolveOpen(false)
    },
    onError: (error) =>
      toast({
         title: t('Unable to save incident'),
         description: error instanceof Error ? t(error.message) : t('Unexpected error.'),
        variant: 'danger',
      }),
  })

  const relatedReadout = useMemo(() => {
    if (!alert) return null
    return {
      reading: alert.readingValue !== null ? `${fmtAdc(alert.readingValue)} ADC` : 'Not recorded',
      threshold: alert.thresholdValue !== null ? `${fmtAdc(alert.thresholdValue)} ADC` : 'Not recorded',
    }
  }, [alert])

  if (isLoading) {
    return <p className="py-20 text-center text-xs text-ink-faint">{t('Loading incident…')}</p>
  }

  if (!incident) {
    return (
      <div className="space-y-4">
        <PageHeader title="Incident not found" description="This incident is not available in your organization." />
        <EmptyState
          icon={FileWarning}
          title="No matching incident"
          description="The record may have been removed, or the URL may be invalid."
          action={
            <Button asChild variant="secondary">
              <Link to="/app/history">
                 <ArrowLeft /> {t('Back to event history')}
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
        to="/app/history"
        className="inline-flex items-center gap-1.5 text-[10px] text-ink-faint transition-colors hover:text-ink"
      >
         <ArrowLeft className="h-3 w-3" /> {t('Event history')}
      </Link>

      <PageHeader
         eyebrow={`${incident.reference} · ${t('Safety incident')}`}
         title={t(incident.title)}
         description={t(incident.summary)}
        actions={
          <>
            <SeverityBadge severity={incident.severity === 'critical' ? 'critical' : 'warning'} />
            <Badge
              variant={incident.status === 'resolved' ? 'safe' : incident.status === 'investigating' ? 'warning' : 'danger'}
            >
              {incident.status === 'resolved' ? <CheckCircle2 className="h-3 w-3" /> : <ShieldAlert className="h-3 w-3" />}
              {STATUS_LABEL[incident.status]}
            </Badge>
          </>
        }
      />

      <div className="grid gap-4 xl:grid-cols-[1fr_380px]">
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Incident context</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-3 sm:grid-cols-2">
              {[
                {
                  icon: ShieldAlert,
                   label: 'Source alert',
                    value: alert ? t(alert.title) : t('No linked alert'),
                  href: alert ? `/app/alerts?alert=${alert.id}` : undefined,
                },
                {
                  icon: UserRound,
                   label: 'Assigned owner',
                   value: incident.ownerName ?? t('Unassigned'),
                },
                {
                  icon: MapPin,
                   label: 'Facility',
                    value: facility ? t(facility.name) : t('Unassigned facility'),
                  href: facility ? `/app/facilities/${facility.id}` : undefined,
                },
                {
                  icon: ClipboardCheck,
                   label: 'Device',
                    value: device ? t(device.name) : t('No device linked'),
                  href: device ? `/app/devices/${device.id}` : undefined,
                },
                {
                  icon: Clock3,
                  label: 'Opened',
                  value: fmtDateTime(incident.openedAt),
                },
                {
                  icon: CheckCircle2,
                  label: 'Closed',
                  value: fmtDateTime(incident.closedAt),
                },
              ].map((item) => {
                const Icon = item.icon
                const value = item.href ? (
                  <Link to={item.href} className="inline-flex items-center gap-1 text-accent hover:underline">
                    {item.value} <ArrowRight className="h-3 w-3" />
                  </Link>
                ) : (
                  item.value
                )
                return (
                  <div key={item.label} className="rounded border border-border bg-surface-deep/35 p-3">
                    <div className="flex items-center gap-1.5 text-ink-faint">
                      <Icon className="h-3.5 w-3.5" />
                     <p className="label-caps">{t(item.label)}</p>
                    </div>
                    <p className="mt-1.5 text-[11px] text-ink">{value}</p>
                  </div>
                )
              })}
            </CardContent>
          </Card>

          {relatedReadout ? (
            <Card>
              <CardHeader>
                <CardTitle>Detection record</CardTitle>
              </CardHeader>
              <CardContent className="grid grid-cols-2 gap-px overflow-hidden rounded border border-border bg-border p-0">
                <div className="bg-surface px-3 py-3">
                   <p className="label-caps">{t('Reading at detection')}</p>
                  <p className="mono-readout mt-1 text-lg font-semibold text-danger">{relatedReadout.reading}</p>
                </div>
                <div className="bg-surface px-3 py-3">
                   <p className="label-caps">{t('Configured threshold')}</p>
                  <p className="mono-readout mt-1 text-lg font-semibold text-warn">{relatedReadout.threshold}</p>
                </div>
              </CardContent>
            </Card>
          ) : null}

          <Card>
            <CardHeader className="flex-row items-center justify-between">
              <div>
                <CardTitle>Incident timeline</CardTitle>
                 <p className="mt-1 text-2xs text-ink-faint">{t('Operator and system actions remain immutable history.')}</p>
              </div>
               <Badge variant="muted">{incident.timeline.length} {t('events')}</Badge>
            </CardHeader>
            <CardContent>
              {incident.timeline.length === 0 ? (
                 <p className="text-xs text-ink-faint">{t('No timeline events recorded.')}</p>
              ) : (
                <ol className="relative space-y-5 border-l border-border pl-5">
                  {[...incident.timeline]
                    .sort((a, b) => a.at.localeCompare(b.at))
                    .map((entry, index) => (
                      <li key={entry.id} className="relative">
                        <span className="absolute -left-[25px] top-0.5 flex h-3.5 w-3.5 items-center justify-center rounded-full border border-accent/35 bg-surface text-accent">
                          <span className="h-1.5 w-1.5 rounded-full bg-accent" />
                        </span>
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                           <p className="text-[11px] font-medium text-ink">{t(entry.action)}</p>
                           {index === incident.timeline.length - 1 ? <Badge variant="default">Latest</Badge> : null}
                        </div>
                         <p className="mt-1 text-[10px] leading-relaxed text-ink-muted">{t(entry.detail)}</p>
                        <p className="mt-1 text-[9px] text-ink-faint">
                           {t(entry.actor)} · {fmtDateTime(entry.at)}
                        </p>
                      </li>
                    ))}
                </ol>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="space-y-4 xl:sticky xl:top-[72px] xl:self-start">
          <Card>
            <CardHeader>
              <CardTitle>Response record</CardTitle>
               <p className="mt-1 text-2xs text-ink-faint">{t('Document what was verified and what happens next.')}</p>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <Label htmlFor="incident-status">Workflow status</Label>
                <Select
                  value={status}
                  onValueChange={(value) => setStatus(value as IncidentStatus)}
                  disabled={!canManage || incident.status === 'resolved'}
                >
                  <SelectTrigger id="incident-status" className="mt-1.5">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.entries(STATUS_LABEL).map(([value, label]) => (
                      <SelectItem key={value} value={value}>
                        {label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label htmlFor="incident-owner">Owner</Label>
                <Select value={ownerId} onValueChange={setOwnerId} disabled={!canManage || incident.status === 'resolved'}>
                  <SelectTrigger id="incident-owner" className="mt-1.5">
                     <SelectValue placeholder={t('Unassigned')} />
                  </SelectTrigger>
                  <SelectContent>
                     <SelectItem value="unassigned">{t('Unassigned')}</SelectItem>
                    {members
                      .filter((member) => member.status === 'active')
                      .map((member) => (
                        <SelectItem key={member.userId} value={member.userId}>
                           {member.fullName} · {t(member.role.replace('_', ' '))}
                        </SelectItem>
                      ))}
                  </SelectContent>
                </Select>
                  {owner ? <p className="mt-1 text-[9px] text-ink-faint">{t('Last active')} {t(fmtRelative(owner.lastActiveAt))}</p> : null}
              </div>
              <div>
                <Label htmlFor="operator-notes">Operator notes</Label>
                <Textarea
                  id="operator-notes"
                  rows={4}
                  className="mt-1.5"
                  value={operatorNotes}
                  onChange={(event) => setOperatorNotes(event.target.value)}
                  disabled={!canManage}
                   placeholder={t('Area inspection, personnel contacted, temporary controls…')}
                />
              </div>
              <div>
                <Label htmlFor="root-cause">Root cause</Label>
                <Textarea
                  id="root-cause"
                  rows={3}
                  className="mt-1.5"
                  value={rootCause}
                  onChange={(event) => setRootCause(event.target.value)}
                  disabled={!canManage}
                   placeholder={t('Pending investigation or confirmed cause…')}
                />
              </div>
              <div>
                <Label htmlFor="corrective-action">Corrective action</Label>
                <Textarea
                  id="corrective-action"
                  rows={3}
                  className="mt-1.5"
                  value={correctiveAction}
                  onChange={(event) => setCorrectiveAction(event.target.value)}
                  disabled={!canManage}
                   placeholder={t('Maintenance, process change, retraining or follow-up…')}
                />
              </div>
              {canManage && incident.status !== 'resolved' ? (
                <div className="flex flex-wrap gap-2">
                  <Button
                    variant="secondary"
                    onClick={() => save.mutate(status)}
                    disabled={save.isPending}
                  >
                     <Save /> {save.isPending ? t('Saving…') : t('Save record')}
                  </Button>
                  <Button
                    variant="default"
                    onClick={() => setResolveOpen(true)}
                    disabled={save.isPending}
                  >
                     <CheckCircle2 /> {t('Resolve incident')}
                  </Button>
                </div>
              ) : null}
              {incident.status === 'resolved' ? (
                <div className="flex items-start gap-2 rounded border border-safe/25 bg-safe/[0.06] p-3">
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-safe" />
                  <p className="text-[10px] leading-relaxed text-ink-muted">
                     {t('This incident was closed at {{time}}. The source alert has its own acknowledgment and resolution lifecycle.', { time: fmtDateTime(incident.closedAt) })}
                  </p>
                </div>
              ) : (
                <div className="flex items-start gap-2 rounded border border-warn/25 bg-warn/[0.06] p-3">
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-warn" />
                  <p className="text-[10px] leading-relaxed text-ink-faint">
                     {t('A lower sensor reading does not close an incident automatically. Resolve only after the area and corrective action have been verified.')}
                  </p>
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4">
              <div className="flex items-start gap-2">
                <StatusDot tone={incident.status === 'resolved' ? 'safe' : incident.severity === 'critical' ? 'danger' : 'warning'} />
                <div>
                   <p className="text-[11px] font-medium text-ink">{t('Safety boundary')}</p>
                  <p className="mt-1 text-[10px] leading-relaxed text-ink-faint">
                     {t('Local alarm logic, ventilation interlocks and emergency systems remain independent of this cloud incident workflow.')}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      <ConfirmDialog
        open={resolveOpen}
        onOpenChange={setResolveOpen}
         title={t('Resolve this incident?')}
         description={t('Confirm that the area was checked, the cause was addressed or documented, and the response record is complete.')}
         confirmLabel={t('Resolve incident')}
        tone="warning"
        pending={save.isPending}
        onConfirm={() => save.mutate('resolved')}
      />
    </div>
  )
}
