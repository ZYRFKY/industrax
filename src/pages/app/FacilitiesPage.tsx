import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import {
  AlertTriangle,
  ArrowRight,
  Building2,
  Cpu,
  MapPin,
  MoreHorizontal,
  Pencil,
  Plus,
  Trash2,
  Wifi,
} from 'lucide-react'
import { PageHeader } from '@/components/domain/PageHeader'
import { StatCard } from '@/components/domain/StatCard'
import { ConditionBadge, StatusDot } from '@/components/domain/StatusBadge'
import { EmptyState } from '@/components/domain/EmptyState'
import { FacilityFormDialog } from '@/components/domain/FacilityFormDialog'
import { ConfirmDialog } from '@/components/domain/ConfirmDialog'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { usePermissions, useWorkspace } from '@/hooks/useWorkspace'
import { useAuth } from '@/providers/AuthProvider'
import { useToast } from '@/providers/ToastProvider'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { repository } from '@/iot'
import { recordActivity } from '@/lib/audit'
import { FACILITY_TYPE_LABEL } from '@/lib/constants'
import type { Facility } from '@/lib/types'
import { cn } from '@/lib/utils'
import { useLanguage } from '@/providers/LanguageProvider'

export default function FacilitiesPage() {
  const { t } = useLanguage()
  useDocumentTitle(t('Facility management'))
  const workspace = useWorkspace()
  const { can } = usePermissions()
  const { profile } = useAuth()
  const { toast } = useToast()
  const queryClient = useQueryClient()

  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Facility | null>(null)
  const [deleting, setDeleting] = useState<Facility | null>(null)

  const stats = useMemo(() => {
    const unassigned = workspace.devices.filter((device) => !device.facilityId).length
    return {
      total: workspace.facilities.length,
      devices: workspace.devices.length,
      alerts: workspace.facilities.reduce((sum, facility) => sum + facility.activeAlerts, 0),
      unassigned,
    }
  }, [workspace.facilities, workspace.devices])

  const remove = useMutation({
    mutationFn: async (facility: Facility) => {
      if (!profile?.organizationId) throw new Error('No organization in session.')
      await repository.deleteFacility(facility.id)
      await recordActivity({
        organizationId: profile.organizationId,
        actor: profile,
        category: 'facility',
        message: `Facility removed — ${facility.name}`,
        detail: 'Assigned devices were moved to unassigned. Telemetry history is retained.',
        severity: 'warning',
      })
    },
    onSuccess: () => {
       toast({ title: t('Facility removed'), description: t('Devices were unassigned, not deleted.'), variant: 'success' })
      void queryClient.invalidateQueries({ queryKey: ['facilities'] })
      void queryClient.invalidateQueries({ queryKey: ['devices'] })
      setDeleting(null)
    },
    onError: (error) =>
      toast({
         title: t('Unable to remove facility'),
         description: error instanceof Error ? t(error.message) : t('Unexpected error.'),
        variant: 'danger',
      }),
  })

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="Assets"
        title="Facility management"
        description="Physical areas that group devices and telemetry. Facility condition reflects the worst active device or alert state."
        actions={
          can('facility.manage') ? (
            <Button
              size="sm"
              onClick={() => {
                setEditing(null)
                setFormOpen(true)
              }}
            >
               <Plus /> {t('Create facility')}
            </Button>
          ) : undefined
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Facilities" value={stats.total} icon={Building2} hint="Monitored areas" />
         <StatCard label="Devices" value={stats.devices} icon={Cpu} tone="accent" hint={`${stats.unassigned} ${t('unassigned')}`} />
        <StatCard
          label="Active alerts"
          value={stats.alerts}
          icon={AlertTriangle}
          tone={stats.alerts > 0 ? 'warning' : 'default'}
          hint="Across all facilities"
        />
        <StatCard
          label="Unassigned devices"
          value={stats.unassigned}
          icon={MapPin}
          tone={stats.unassigned > 0 ? 'warning' : 'default'}
          hint="Assign for localization"
        />
      </div>

      {workspace.facilities.length === 0 ? (
        <EmptyState
          icon={Building2}
          title="No facilities yet"
          description="Create a facility so operators can localize alerts and compare conditions by area."
          action={
            can('facility.manage') ? (
              <Button onClick={() => setFormOpen(true)}>
                 <Plus /> {t('Create facility')}
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {workspace.facilities.map((facility) => {
            const devices = workspace.devices.filter((device) => device.facilityId === facility.id)
            return (
              <Card key={facility.id} className="group relative overflow-hidden">
                <div
                  className={cn(
                    'h-0.5 w-full',
                    facility.condition === 'safe' && 'bg-safe/60',
                    facility.condition === 'warning' && 'bg-warn/70',
                    facility.condition === 'danger' && 'bg-danger/80',
                    facility.condition === 'unknown' && 'bg-border',
                  )}
                />
                <CardContent className="p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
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
                          pulse={facility.condition === 'danger'}
                        />
                        <Link
                          to={`/app/facilities/${facility.id}`}
                          className="truncate text-sm font-semibold text-ink hover:text-accent"
                        >
                          {t(facility.name)}
                        </Link>
                      </div>
                      <p className="mt-0.5 font-mono text-[10px] text-ink-faint">
                           {facility.code} · {t(FACILITY_TYPE_LABEL[facility.type])}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <ConditionBadge condition={facility.condition} />
                      {can('facility.manage') ? (
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                              <Button variant="ghost" size="icon-sm" aria-label={t('Actions for {{name}}', { name: t(facility.name) })}>
                              <MoreHorizontal />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem
                              onClick={() => {
                                setEditing(facility)
                                setFormOpen(true)
                              }}
                            >
                               <Pencil /> {t('Edit facility')}
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem className="text-danger focus:text-danger" onClick={() => setDeleting(facility)}>
                               <Trash2 /> {t('Delete facility')}
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      ) : null}
                    </div>
                  </div>

                  <p className="mt-3 flex items-center gap-1.5 text-[10px] text-ink-faint">
                    <MapPin className="h-3 w-3" />
                      {facility.location ? t(facility.location) : t('Location not recorded')}
                  </p>

                  <div className="mt-3 grid grid-cols-3 gap-px overflow-hidden rounded border border-border bg-border">
                    <div className="bg-surface-deep/50 px-2.5 py-2">
                       <p className="label-caps">{t('Devices')}</p>
                      <p className="mono-readout mt-0.5 text-sm font-semibold">{facility.deviceCount}</p>
                    </div>
                    <div className="bg-surface-deep/50 px-2.5 py-2">
                       <p className="label-caps">{t('Online')}</p>
                      <p className="mono-readout mt-0.5 text-sm font-semibold text-safe">{facility.onlineCount}</p>
                    </div>
                    <div className="bg-surface-deep/50 px-2.5 py-2">
                       <p className="label-caps">{t('Alerts')}</p>
                      <p
                        className={cn(
                          'mono-readout mt-0.5 text-sm font-semibold',
                          facility.activeAlerts > 0 ? 'text-warn' : 'text-ink',
                        )}
                      >
                        {facility.activeAlerts}
                      </p>
                    </div>
                  </div>

                  <div className="mt-3 space-y-1.5">
                    {devices.slice(0, 3).map((device) => (
                      <Link
                        key={device.id}
                        to={`/app/devices/${device.id}`}
                        className="flex items-center justify-between gap-2 rounded border border-border/60 bg-white/[0.015] px-2 py-1.5 transition-colors hover:border-border-strong"
                      >
                        <span className="flex min-w-0 items-center gap-1.5">
                          <Wifi
                            className={cn(
                              'h-3 w-3 shrink-0',
                              device.status === 'online' ? 'text-safe' : 'text-ink-faint',
                            )}
                          />
                          <span className="truncate text-[10px] text-ink-muted">{t(device.name)}</span>
                        </span>
                        <span className="font-mono text-[9px] text-ink-faint">
                          {device.latestReading?.rawAdc !== undefined && device.latestReading?.rawAdc !== null
                            ? `${device.latestReading.rawAdc} ADC`
                             : t('no data')}
                        </span>
                      </Link>
                    ))}
                    {devices.length > 3 ? (
                       <p className="text-[9px] text-ink-faint">+{devices.length - 3} {t('more devices')}</p>
                    ) : null}
                    {devices.length === 0 ? (
                      <p className="rounded border border-dashed border-border px-2 py-2 text-center text-[9px] text-ink-faint">
                         {t('No devices assigned')}
                      </p>
                    ) : null}
                  </div>

                  <div className="mt-3 flex items-center justify-between border-t border-border pt-2.5">
                     <Badge variant="muted">{t(FACILITY_TYPE_LABEL[facility.type])}</Badge>
                    <Link
                      to={`/app/facilities/${facility.id}`}
                      className="inline-flex items-center gap-1 text-[10px] font-medium text-accent hover:underline"
                    >
                       {t('Open facility')} <ArrowRight className="h-3 w-3" />
                    </Link>
                  </div>
                </CardContent>
              </Card>
            )
          })}
        </div>
      )}

      <FacilityFormDialog
        open={formOpen}
        onOpenChange={(open) => {
          setFormOpen(open)
          if (!open) setEditing(null)
        }}
        facility={editing}
      />

      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(open) => {
          if (!open) setDeleting(null)
        }}
         title={deleting ? t('Delete {{name}}?', { name: deleting.name }) : t('Delete facility?')}
         description={t('Devices assigned to this facility become unassigned. Their telemetry and alerts are retained.')}
         confirmLabel={t('Delete facility')}
        tone="danger"
        pending={remove.isPending}
        onConfirm={() => {
          if (deleting) remove.mutate(deleting)
        }}
      />
    </div>
  )
}
