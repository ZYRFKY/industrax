import { useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Building2,
  Cpu,
  Gauge,
  MapPin,
  Pencil,
  Radio,
  ShieldCheck,
  Wifi,
} from 'lucide-react'
import { PageHeader } from '@/components/domain/PageHeader'
import { ConditionBadge, DeviceStatusBadge, StatusDot } from '@/components/domain/StatusBadge'
import { EmptyState } from '@/components/domain/EmptyState'
import { DeviceTable } from '@/components/domain/DeviceTable'
import { AlertListRow } from '@/components/domain/AlertListRow'
import { FacilityFormDialog } from '@/components/domain/FacilityFormDialog'
import { GasTrendChart } from '@/components/charts/Charts'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { useFacilityModel, usePermissions, useReadings } from '@/hooks/useWorkspace'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { buildSeries, summarizeReadings } from '@/lib/analytics'
import { fmtAdc, fmtDateTime, fmtRelative } from '@/lib/format'
import { FACILITY_TYPE_LABEL } from '@/lib/constants'
import { cn } from '@/lib/utils'
import { useLanguage } from '@/providers/LanguageProvider'

const PERIODS = [
  { label: '6 hours', hours: 6, bucket: 'minute' as const },
  { label: '24 hours', hours: 24, bucket: 'hour' as const },
  { label: '7 days', hours: 168, bucket: 'hour' as const },
]

export default function FacilityDetailPage() {
  const { t } = useLanguage()
  useDocumentTitle(t('Facility detail'))
  const { id } = useParams<{ id: string }>()
  const { facility, devices, activeAlerts, incidents, settings, isLoading } = useFacilityModel(id)
  const { can } = usePermissions()
  const [editOpen, setEditOpen] = useState(false)
  const [period, setPeriod] = useState(PERIODS[1])

  const { data: rawReadings = [] } = useReadings({
    facilityId: facility?.id,
    limit: 1400,
    order: 'desc',
    enabled: Boolean(facility),
  })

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

  const facilityDevices = useMemo(
    () => (facility ? devices.filter((device) => device.facilityId === facility.id) : []),
    [devices, facility],
  )
  const facilityAlerts = useMemo(
    () => (facility ? activeAlerts.filter((alert) => alert.facilityId === facility.id) : []),
    [activeAlerts, facility],
  )
  const facilityIncidents = useMemo(
    () => (facility ? incidents.filter((incident) => incident.facilityId === facility.id) : []),
    [incidents, facility],
  )

  const stats = useMemo(() => {
    const values = facilityDevices
      .map((device) => device.latestReading?.rawAdc)
      .filter((value): value is number => typeof value === 'number')
    return {
      devices: facilityDevices.length,
      online: facilityDevices.filter((device) => device.status === 'online').length,
      alerts: facilityAlerts.length,
      avg: values.length ? Math.round(values.reduce((a, b) => a + b, 0) / values.length) : null,
      reporting: values.length,
    }
  }, [facilityDevices, facilityAlerts])

  if (isLoading) {
    return <p className="py-20 text-center text-xs text-ink-faint">{t('Loading facility…')}</p>
  }

  if (!facility) {
    return (
      <div className="space-y-4">
        <PageHeader title="Facility not found" description="This facility does not exist in your organization." />
        <EmptyState
          icon={Building2}
          title="No matching facility"
          description="Check the facility or return to facility management."
          action={
            <Button asChild variant="secondary">
              <Link to="/app/facilities">
                 <ArrowLeft /> {t('Back to facilities')}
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
        to="/app/facilities"
        className="inline-flex items-center gap-1.5 text-[10px] text-ink-faint transition-colors hover:text-ink"
      >
         <ArrowLeft className="h-3 w-3" /> {t('Facility management')}
      </Link>

      <PageHeader
         eyebrow={`${t(FACILITY_TYPE_LABEL[facility.type])} · ${facility.code}`}
         title={t(facility.name)}
          description={facility.description ? t(facility.description) : t('No facility description recorded.')}
        actions={
          <>
            <ConditionBadge condition={facility.condition} />
            <Badge variant="outline" className="normal-case tracking-normal">
                <MapPin className="h-3 w-3" /> {facility.location ? t(facility.location) : t('No location')}
            </Badge>
            {can('facility.manage') ? (
              <Button size="sm" onClick={() => setEditOpen(true)}>
                <Pencil /> Edit facility
              </Button>
            ) : null}
          </>
        }
      />

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {[
           { label: 'Devices', value: stats.devices, icon: Cpu, tone: 'text-ink' },
           { label: 'Online', value: stats.online, icon: Wifi, tone: 'text-safe' },
          {
            label: 'Active alerts',
            value: stats.alerts,
            icon: AlertTriangle,
            tone: stats.alerts > 0 ? 'text-warn' : 'text-ink',
          },
          { label: 'Avg raw ADC', value: fmtAdc(stats.avg), icon: Gauge, tone: 'text-accent' },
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

      <div className="grid gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader className="flex-row items-start justify-between gap-3">
            <div>
              <CardTitle>Facility aggregate trend</CardTitle>
              <p className="mt-1 text-2xs text-ink-faint">
                 {t('Mean raw ADC across {{devices}} reporting devices · {{samples}} samples · {{period}}', {
                   devices: stats.reporting,
                   samples: summary.count,
                   period: t(period.label),
                 })}
              </p>
            </div>
            <div className="flex flex-wrap gap-1">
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
              <GasTrendChart data={series} height={290} showThresholds={false} />
            ) : (
              <EmptyState
                compact
                icon={Radio}
                title="No facility telemetry in this period"
                description="Aggregates are computed only from stored samples. Missing data is not interpolated."
              />
            )}
            <div className="mt-3 grid grid-cols-2 gap-px overflow-hidden rounded border border-border bg-border sm:grid-cols-4">
              {[
                 ['Minimum', fmtAdc(summary.min)],
                 ['Average', fmtAdc(summary.avg)],
                 ['Maximum', fmtAdc(summary.max)],
                 ['Samples', String(summary.count)],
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
            <CardHeader className="flex-row items-center justify-between">
              <CardTitle>Open alerts</CardTitle>
              <Badge variant={facilityAlerts.length ? 'warning' : 'safe'}>{facilityAlerts.length}</Badge>
            </CardHeader>
            <CardContent className="px-0 pb-0 pt-0">
              {facilityAlerts.length === 0 ? (
                <div className="px-4 py-8 text-center">
                  <ShieldCheck className="mx-auto h-6 w-6 text-safe/70" />
                   <p className="mt-2 text-xs text-ink">{t('No active alerts in this facility')}</p>
                </div>
              ) : (
                facilityAlerts.slice(0, 6).map((alert) => (
                  <AlertListRow
                    key={alert.id}
                    alert={alert}
                    device={devices.find((device) => device.id === alert.deviceId)}
                    dense
                  />
                ))
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Facility record</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2.5 text-[11px]">
              {[
                ['Code', facility.code],
                 ['Type', t(FACILITY_TYPE_LABEL[facility.type])],
                 ['Location', facility.location || t('Not recorded')],
                 ['Created', fmtDateTime(facility.createdAt)],
                 ['Last updated', fmtDateTime(facility.updatedAt)],
                 ['Stale limit', `${settings.staleAfterSeconds}s`],
                 ['Offline limit', `${settings.offlineAfterSeconds}s`],
              ].map(([label, value]) => (
                <div key={label} className="flex justify-between gap-3">
                   <span className="text-ink-faint">{t(label)}</span>
                  <span className="text-right font-mono text-[10px] text-ink">{value}</span>
                </div>
              ))}
              {facilityIncidents.length > 0 ? (
                <div className="border-t border-border pt-2.5">
                   <p className="label-caps mb-1.5">{t('Incidents')}</p>
                  {facilityIncidents.slice(0, 3).map((incident) => (
                    <Link
                      key={incident.id}
                      to={`/app/incidents/${incident.id}`}
                      className="flex items-center justify-between gap-2 py-1 text-[10px] text-ink-muted hover:text-accent"
                    >
                      <span className="truncate">
                         {incident.reference} · {t(incident.title)}
                      </span>
                      <ArrowRight className="h-3 w-3 shrink-0" />
                    </Link>
                  ))}
                </div>
              ) : null}
            </CardContent>
          </Card>
        </div>
      </div>

      <Card>
        <CardHeader className="flex-row items-center justify-between">
          <div>
            <CardTitle>Devices in this facility</CardTitle>
             <p className="mt-1 text-2xs text-ink-faint">{t('Connection, freshness and gas state')}</p>
          </div>
          <Button asChild variant="ghost" size="sm">
            <Link to="/app/devices">
               {t('All devices')} <ArrowRight />
            </Link>
          </Button>
        </CardHeader>
        <CardContent className="px-0 pb-0 pt-0">
          {facilityDevices.length === 0 ? (
            <EmptyState
              compact
              icon={Cpu}
              title="No devices assigned"
              description="Assign a device to this facility from its configuration to localize telemetry and alerts."
            />
          ) : (
            <DeviceTable devices={facilityDevices} />
          )}
        </CardContent>
      </Card>

      <div className="flex flex-wrap items-center gap-2 text-[10px] text-ink-faint">
        <StatusDot tone={facility.condition === 'unknown' ? 'muted' : facility.condition} />
        <span>
           {t('Facility condition is derived from the worst active device state and open alert severity. It is not a certified area classification.')}
        </span>
      </div>

      <FacilityFormDialog open={editOpen} onOpenChange={setEditOpen} facility={facility} />
    </div>
  )
}
