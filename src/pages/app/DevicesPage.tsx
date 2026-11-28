import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import {
  ArrowUpRight,
  Cpu,
  Download,
  MoreHorizontal,
  Pencil,
  Plus,
  Search,
  Settings2,
  ShieldAlert,
  Trash2,
  WifiOff,
} from 'lucide-react'
import { PageHeader } from '@/components/domain/PageHeader'
import { StatCard } from '@/components/domain/StatCard'
import { ConditionBadge, DeviceStatusBadge, CalibrationBadge, SourceBadge } from '@/components/domain/StatusBadge'
import { EmptyState } from '@/components/domain/EmptyState'
import { DeviceFormDialog } from '@/components/domain/DeviceFormDialog'
import { ConfirmDialog } from '@/components/domain/ConfirmDialog'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { usePermissions, useWorkspace } from '@/hooks/useWorkspace'
import { useAuth } from '@/providers/AuthProvider'
import { useToast } from '@/providers/ToastProvider'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { repository } from '@/iot'
import { recordActivity } from '@/lib/audit'
import { fmtAdc, fmtRelative } from '@/lib/format'
import { downloadBlob } from '@/lib/utils'
import type { Device } from '@/lib/types'
import { useLanguage } from '@/providers/LanguageProvider'

export default function DevicesPage() {
  const { t } = useLanguage()
  useDocumentTitle(t('Device management'))
  const workspace = useWorkspace()
  const { can } = usePermissions()
  const { profile } = useAuth()
  const { toast } = useToast()
  const queryClient = useQueryClient()

  const [search, setSearch] = useState('')
  const [facilityId, setFacilityId] = useState('all')
  const [status, setStatus] = useState('all')
  const [calibration, setCalibration] = useState('all')
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Device | null>(null)
  const [deleting, setDeleting] = useState<Device | null>(null)

  const devices = useMemo(() => {
    const term = search.trim().toLowerCase()
    return workspace.devices.filter((device) => {
      if (facilityId !== 'all' && device.facilityId !== facilityId) return false
      if (status !== 'all' && device.status !== status) return false
      if (calibration !== 'all' && device.calibration.status !== calibration) return false
      if (!term) return true
      return (
        device.name.toLowerCase().includes(term) ||
        device.deviceId.toLowerCase().includes(term) ||
        (device.facilityName ?? '').toLowerCase().includes(term) ||
        device.location.toLowerCase().includes(term)
      )
    })
  }, [workspace.devices, search, facilityId, status, calibration])

  const stats = useMemo(
    () => ({
      total: workspace.devices.length,
      online: workspace.devices.filter((d) => d.status === 'online').length,
      offline: workspace.devices.filter((d) => d.status === 'offline').length,
      uncalibrated: workspace.devices.filter((d) => d.calibration.status !== 'calibrated').length,
      unassigned: workspace.devices.filter((d) => !d.facilityId).length,
    }),
    [workspace.devices],
  )

  const remove = useMutation({
    mutationFn: async (device: Device) => {
      if (!profile?.organizationId) throw new Error('No organization in session.')
      await repository.deleteDevice(device.id)
      await recordActivity({
        organizationId: profile.organizationId,
        actor: profile,
        category: 'device',
        message: `Device removed — ${device.name}`,
        detail: `${device.deviceId} and its stored readings were deleted.`,
        severity: 'warning',
      })
    },
    onSuccess: () => {
       toast({ title: t('Device removed'), description: t('Telemetry and alerts for this device were deleted.'), variant: 'success' })
      void queryClient.invalidateQueries({ queryKey: ['devices'] })
      void queryClient.invalidateQueries({ queryKey: ['readings'] })
      void queryClient.invalidateQueries({ queryKey: ['alerts'] })
      setDeleting(null)
    },
    onError: (error) =>
      toast({
         title: t('Unable to remove device'),
         description: error instanceof Error ? t(error.message) : t('Unexpected error.'),
        variant: 'danger',
      }),
  })

  const exportCsv = () => {
    const header = 'device_id,name,facility,status,raw_adc,condition,calibration,last_heartbeat,warning_adc,danger_adc\n'
    const rows = devices
      .map((device) =>
        [
          device.deviceId,
          device.name,
          device.facilityName ?? '',
          device.status,
          device.latestReading?.rawAdc ?? '',
          device.condition,
          device.calibration.status,
          device.lastHeartbeat ?? '',
          device.thresholds.warningAdc,
          device.thresholds.dangerAdc,
        ]
          .map((cell) => `"${String(cell).replace(/"/g, '""')}"`)
          .join(','),
      )
      .join('\n')
    downloadBlob(header + rows, `industrax-devices-${new Date().toISOString().slice(0, 10)}.csv`, 'text/csv;charset=utf-8')
  }

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="Assets"
        title="Device management"
        description="Register ESP32 nodes, assign facilities, configure sensor-specific thresholds and record calibration."
        actions={
          <>
            <Button variant="secondary" size="sm" onClick={exportCsv}>
               <Download /> {t('Export CSV')}
            </Button>
            {can('device.manage') ? (
              <Button
                size="sm"
                onClick={() => {
                  setEditing(null)
                  setFormOpen(true)
                }}
              >
                 <Plus /> {t('Register device')}
              </Button>
            ) : null}
          </>
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
         <StatCard label="Registered devices" value={stats.total} icon={Cpu} hint={`${stats.unassigned} ${t('unassigned')}`} />
        <StatCard
          label="Online"
          value={stats.online}
          tone="safe"
          icon={WifiOff}
           hint={`${stats.offline} ${t('offline')}`}
        />
        <StatCard
          label="Uncalibrated"
          value={stats.uncalibrated}
          tone={stats.uncalibrated > 0 ? 'warning' : 'default'}
          icon={ShieldAlert}
          hint="Raw ADC only — ppm disabled"
        />
        <StatCard
          label="Facilities"
          value={workspace.facilities.length}
          tone="accent"
          icon={Settings2}
          hint="Physical areas in scope"
        />
      </div>

      <Card>
        <CardContent className="p-3">
          <div className="flex flex-col gap-2 lg:flex-row lg:items-center">
            <div className="relative flex-1">
              <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-faint" />
              <Input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                 placeholder={t('Search by name, hardware ID, location…')}
                className="pl-8"
                 aria-label={t('Search devices')}
              />
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:w-auto">
              <Select value={facilityId} onValueChange={setFacilityId}>
                <SelectTrigger className="lg:w-[170px]">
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
              <Select value={status} onValueChange={setStatus}>
                <SelectTrigger className="lg:w-[140px]">
                   <SelectValue placeholder={t('Connection')} />
                </SelectTrigger>
                <SelectContent>
                   <SelectItem value="all">{t('Any status')}</SelectItem>
                   <SelectItem value="online">{t('Online')}</SelectItem>
                   <SelectItem value="degraded">{t('Degraded')}</SelectItem>
                   <SelectItem value="offline">{t('Offline')}</SelectItem>
                </SelectContent>
              </Select>
              <Select value={calibration} onValueChange={setCalibration}>
                <SelectTrigger className="lg:w-[150px]">
                   <SelectValue placeholder={t('Calibration')} />
                </SelectTrigger>
                <SelectContent>
                   <SelectItem value="all">{t('Any calibration')}</SelectItem>
                   <SelectItem value="calibrated">{t('Calibrated')}</SelectItem>
                   <SelectItem value="uncalibrated">{t('Uncalibrated')}</SelectItem>
                   <SelectItem value="expired">{t('Expired')}</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      {workspace.devices.length === 0 ? (
        <EmptyState
          icon={Cpu}
          title="No devices registered"
          description="Register the first ESP32 + MQ-2 node. Until it sends a heartbeat it remains offline and is not treated as monitoring."
          action={
            can('device.manage') ? (
              <Button onClick={() => setFormOpen(true)}>
                 <Plus /> {t('Register device')}
              </Button>
            ) : undefined
          }
        />
      ) : (
        <Card>
          <CardContent className="p-0">
            {devices.length === 0 ? (
               <p className="px-4 py-12 text-center text-xs text-ink-faint">{t('No devices match the current filters.')}</p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                     <TableHead>{t('Device')}</TableHead>
                     <TableHead className="hidden lg:table-cell">{t('Facility')}</TableHead>
                     <TableHead>{t('Connection')}</TableHead>
                     <TableHead>{t('Gas state')}</TableHead>
                     <TableHead>{t('Raw ADC')}</TableHead>
                     <TableHead className="hidden xl:table-cell">{t('Thresholds (ADC)')}</TableHead>
                     <TableHead className="hidden md:table-cell">{t('Calibration')}</TableHead>
                     <TableHead className="hidden sm:table-cell">{t('Heartbeat')}</TableHead>
                    <TableHead className="w-8" />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {devices.map((device) => (
                    <TableRow key={device.id}>
                      <TableCell>
                        <Link to={`/app/devices/${device.id}`} className="group block min-w-0">
                          <span className="flex items-center gap-1.5">
                            <span className="truncate text-xs font-medium text-ink group-hover:text-accent">
                              {t(device.name)}
                            </span>
                            {device.latestReading ? <SourceBadge source={device.latestReading.source} /> : null}
                          </span>
                          <span className="mt-0.5 block font-mono text-[10px] text-ink-faint">
                            {device.deviceId}
                            {device.location ? ` · ${t(device.location)}` : ''}
                          </span>
                        </Link>
                      </TableCell>
                      <TableCell className="hidden lg:table-cell">
                          <span className="text-xs text-ink-muted">{device.facilityName ? t(device.facilityName) : t('Unassigned')}</span>
                      </TableCell>
                      <TableCell>
                        <DeviceStatusBadge status={device.status} />
                      </TableCell>
                      <TableCell>
                        <ConditionBadge condition={device.condition} />
                      </TableCell>
                      <TableCell>
                        <span className="font-mono text-xs text-ink">{fmtAdc(device.latestReading?.rawAdc ?? null)}</span>
                        {device.latestReading?.estimatedPpm !== null && device.latestReading?.estimatedPpm !== undefined ? (
                          <span className="ml-1 font-mono text-[10px] text-ink-faint">
                            ≈ {device.latestReading.estimatedPpm} ppm
                          </span>
                        ) : (
                           <span className="ml-1 text-[9px] uppercase tracking-label text-ink-faint">{t('raw')}</span>
                        )}
                      </TableCell>
                      <TableCell className="hidden xl:table-cell">
                        <span className="font-mono text-[10px] text-ink-muted">
                          <span className="text-warn/90">{device.thresholds.warningAdc}</span>
                          {' / '}
                          <span className="text-danger/90">{device.thresholds.dangerAdc}</span>
                        </span>
                      </TableCell>
                      <TableCell className="hidden md:table-cell">
                        <CalibrationBadge status={device.calibration.status} />
                      </TableCell>
                      <TableCell className="hidden sm:table-cell">
                         <span className="font-mono text-[10px] text-ink-muted">{t(fmtRelative(device.lastHeartbeat))}</span>
                      </TableCell>
                      <TableCell>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                           <Button variant="ghost" size="icon-sm" aria-label={t('Actions for {{name}}', { name: device.name })}>
                              <MoreHorizontal />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem asChild>
                              <Link to={`/app/devices/${device.id}`}>
                                 <ArrowUpRight /> {t('Open device')}
                              </Link>
                            </DropdownMenuItem>
                            {can('device.manage') ? (
                              <>
                                <DropdownMenuItem
                                  onClick={() => {
                                    setEditing(device)
                                    setFormOpen(true)
                                  }}
                                >
                                   <Pencil /> {t('Edit configuration')}
                                </DropdownMenuItem>
                                <DropdownMenuSeparator />
                                <DropdownMenuItem
                                  className="text-danger focus:text-danger"
                                  onClick={() => setDeleting(device)}
                                >
                                   <Trash2 /> {t('Delete device')}
                                </DropdownMenuItem>
                              </>
                            ) : null}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      )}

      <div className="flex flex-wrap items-center gap-2 text-[10px] text-ink-faint">
        <Badge variant="muted">MQ-2</Badge>
        <span>
           {t('Raw ADC is the primary record. Concentration estimates appear only for calibrated devices and remain indicative for the specific installation.')}
        </span>
      </div>

      <DeviceFormDialog
        open={formOpen}
        onOpenChange={(open) => {
          setFormOpen(open)
          if (!open) setEditing(null)
        }}
        device={editing}
        facilities={workspace.facilities}
      />

      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(open) => {
          if (!open) setDeleting(null)
        }}
         title={deleting ? t('Delete {{name}}?', { name: deleting.name }) : t('Delete device?')}
         description={t('This removes the device, its stored telemetry, alerts and commands from the organization. Historical safety records for other devices are unaffected.')}
         confirmLabel={t('Delete device')}
        tone="danger"
        pending={remove.isPending}
        onConfirm={() => {
          if (deleting) remove.mutate(deleting)
        }}
      />
    </div>
  )
}
