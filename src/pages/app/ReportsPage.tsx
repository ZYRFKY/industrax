import { useMemo, useState } from 'react'
import {
  AlertTriangle,
  CalendarDays,
  CheckCircle2,
  Download,
  FileBarChart,
  FileText,
  Printer,
  Radio,
  ShieldAlert,
} from 'lucide-react'
import { PageHeader } from '@/components/domain/PageHeader'
import { EmptyState } from '@/components/domain/EmptyState'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { useOrganization, useReadings, useWorkspace } from '@/hooks/useWorkspace'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { buildSeries, summarizeReadings } from '@/lib/analytics'
import { downloadBlob } from '@/lib/utils'
import { fmtAdc, fmtDateTime, fmtRelative } from '@/lib/format'
import { isDemoMode } from '@/iot'
import { useLanguage } from '@/providers/LanguageProvider'

const PERIODS = [
  { value: '1', label: 'Last 24 hours', days: 1 },
  { value: '7', label: 'Last 7 days', days: 7 },
  { value: '30', label: 'Last 30 days', days: 30 },
  { value: '90', label: 'Last 90 days', days: 90 },
]

export default function ReportsPage() {
  const { t } = useLanguage()
  useDocumentTitle(t('Reports'))
  const workspace = useWorkspace()
  const { data: organization } = useOrganization()
  const [periodValue, setPeriodValue] = useState('7')
  const [facilityId, setFacilityId] = useState('all')
  const [deviceId, setDeviceId] = useState('all')
  const [generatedAt, setGeneratedAt] = useState<string | null>(null)
  const period = PERIODS.find((entry) => entry.value === periodValue) ?? PERIODS[1]

  const { data: readings = [] } = useReadings({
    facilityId: facilityId === 'all' ? undefined : facilityId,
    deviceId: deviceId === 'all' ? undefined : deviceId,
    limit: 12_000,
    order: 'asc',
  })

  const from = useMemo(() => new Date(Date.now() - period.days * 86_400_000), [period.days])
  const filteredReadings = useMemo(
    () => readings.filter((reading) => new Date(reading.timestamp).getTime() >= from.getTime()),
    [readings, from],
  )
  const filteredAlerts = useMemo(
    () =>
      workspace.alerts.filter(
        (alert) =>
          new Date(alert.createdAt).getTime() >= from.getTime() &&
          (facilityId === 'all' || alert.facilityId === facilityId) &&
          (deviceId === 'all' || alert.deviceId === deviceId),
      ),
    [workspace.alerts, from, facilityId, deviceId],
  )
  const filteredIncidents = useMemo(
    () =>
      workspace.incidents.filter(
        (incident) =>
          new Date(incident.openedAt).getTime() >= from.getTime() &&
          (facilityId === 'all' || incident.facilityId === facilityId) &&
          (deviceId === 'all' || incident.deviceId === deviceId),
      ),
    [workspace.incidents, from, facilityId, deviceId],
  )
  const summary = useMemo(() => summarizeReadings(filteredReadings), [filteredReadings])
  const series = useMemo(() => buildSeries(filteredReadings, period.days <= 2 ? 'hour' : 'day'), [filteredReadings, period.days])
  const selectedFacility = workspace.facilities.find((facility) => facility.id === facilityId)
  const selectedDevice = workspace.devices.find((device) => device.id === deviceId)

  const reportTitle = selectedDevice
     ? t('{{name}} monitoring report', { name: t(selectedDevice.name) })
    : selectedFacility
       ? t('{{name}} monitoring report', { name: t(selectedFacility.name) })
      : t('Organization monitoring report')

  const generate = () => {
    const now = new Date().toISOString()
    setGeneratedAt(now)
    window.setTimeout(() => window.print(), 100)
  }

  const exportCsv = () => {
    const header = 'timestamp,device_id,facility,raw_adc,estimated_ppm,status,source\n'
    const rows = filteredReadings
      .map((reading) => {
        const device = workspace.devices.find((entry) => entry.id === reading.deviceId)
        const facility = workspace.facilities.find((entry) => entry.id === reading.facilityId)
        return [
          reading.timestamp,
          device?.deviceId ?? reading.deviceId,
          facility?.name ?? '',
          reading.rawAdc,
          reading.estimatedPpm ?? '',
          reading.status,
          reading.source,
        ]
          .map((cell) => `"${String(cell).replace(/"/g, '""')}"`)
          .join(',')
      })
      .join('\n')
    downloadBlob(
      header + rows,
      `industrax-report-data-${new Date().toISOString().slice(0, 10)}.csv`,
      'text/csv;charset=utf-8',
    )
  }

  return (
    <div className="space-y-4">
      <div className="no-print">
        <PageHeader
          eyebrow="Intelligence"
          title="Reports"
          description="Generate an auditable monitoring report or print to PDF from the browser. Every figure comes from stored telemetry and event records."
          actions={
            <>
              <Button variant="secondary" size="sm" onClick={exportCsv} disabled={filteredReadings.length === 0}>
                <Download /> Export data
              </Button>
              <Button size="sm" onClick={generate}>
                <Printer /> Generate PDF
              </Button>
            </>
          }
        />
      </div>

      <Card className="no-print">
        <CardContent className="flex flex-col gap-2 p-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-2">
            <FileBarChart className="h-4 w-4 text-accent" />
            <div>
               <p className="text-xs font-medium text-ink">{t('Report parameters')}</p>
               <p className="text-[10px] text-ink-faint">{t('Choose the scope before printing or exporting.')}</p>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-2 sm:flex">
            <Select value={periodValue} onValueChange={setPeriodValue}>
              <SelectTrigger className="sm:w-[160px]">
                <CalendarDays className="mr-1 h-3.5 w-3.5 text-ink-faint" />
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {PERIODS.map((entry) => (
                  <SelectItem key={entry.value} value={entry.value}>
                    {entry.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={facilityId} onValueChange={(value) => { setFacilityId(value); setDeviceId('all') }}>
              <SelectTrigger className="sm:w-[180px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All facilities</SelectItem>
                {workspace.facilities.map((facility) => (
                  <SelectItem key={facility.id} value={facility.id}>
                     {t(facility.name)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={deviceId} onValueChange={setDeviceId}>
              <SelectTrigger className="sm:w-[180px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All devices</SelectItem>
                {workspace.devices
                  .filter((device) => facilityId === 'all' || device.facilityId === facilityId)
                  .map((device) => (
                    <SelectItem key={device.id} value={device.id}>
                       {t(device.name)}
                    </SelectItem>
                  ))}
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      <article id="industrax-report" className="space-y-5 rounded-lg border border-border bg-surface p-5 shadow-panel sm:p-7 print:border-0 print:bg-white print:p-0 print:text-slate-900 print:shadow-none">
        <header className="border-b border-border pb-5 print:border-slate-300">
          <div className="flex flex-wrap items-start justify-between gap-5">
            <div>
              <div className="flex items-center gap-2">
                <span className="flex h-8 w-8 items-center justify-center rounded border border-accent/30 bg-accent/10 text-accent print:border-slate-400 print:bg-slate-100 print:text-slate-800">
                  <FileText className="h-4 w-4" />
                </span>
                <div>
                  <p className="font-display text-sm font-bold tracking-[0.16em] text-ink print:text-slate-900">INDUSTRAX</p>
                   <p className="text-[9px] uppercase tracking-label text-ink-faint print:text-slate-500">{t('Industrial gas monitoring & safety operations')}</p>
                </div>
              </div>
              <h1 className="mt-6 font-display text-2xl font-semibold text-ink print:text-slate-900">{reportTitle}</h1>
              <p className="mt-1 text-xs text-ink-muted print:text-slate-600">
                 {t(period.label)} · {from.toLocaleString()} {t('to')} {new Date().toLocaleString()}
              </p>
            </div>
            <div className="text-right text-[10px] text-ink-faint print:text-slate-500">
              <p className="font-medium text-ink print:text-slate-900">{workspace.settings.timezone}</p>
               <p className="mt-1">{t('Generated')} {fmtDateTime(generatedAt ?? new Date().toISOString())}</p>
               <p className="mt-1">{isDemoMode ? t('DEMO DATA — simulated telemetry') : t('LIVE DATA — cloud telemetry')}</p>
            </div>
          </div>
        </header>

        <section className="grid gap-3 sm:grid-cols-4">
          {[
            ['Samples', summary.count.toLocaleString()],
            ['Average raw ADC', fmtAdc(summary.avg)],
            ['Peak raw ADC', fmtAdc(summary.max)],
            ['Alert events', String(filteredAlerts.length)],
          ].map(([label, value]) => (
            <div key={label} className="rounded border border-border bg-surface-deep/35 p-3 print:border-slate-300 print:bg-slate-50">
             <p className="label-caps print:text-slate-500">{t(label)}</p>
              <p className="mono-readout mt-1.5 text-lg font-semibold print:text-slate-900">{value}</p>
            </div>
          ))}
        </section>

        <section className="grid gap-4 lg:grid-cols-2">
          <Card className="print:border-slate-300 print:bg-white print:shadow-none">
            <CardHeader>
               <CardTitle className="print:text-slate-900">Scope</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-[11px] print:text-slate-700">
               <div className="flex justify-between gap-3"><span>{t('Organization')}</span><span className="font-medium text-ink print:text-slate-900">{organization?.name ?? t('Organization')}</span></div>
                <div className="flex justify-between gap-3"><span>{t('Facility filter')}</span><span className="font-medium text-ink print:text-slate-900">{selectedFacility ? t(selectedFacility.name) : t('All facilities')}</span></div>
                <div className="flex justify-between gap-3"><span>{t('Device filter')}</span><span className="font-medium text-ink print:text-slate-900">{selectedDevice ? t(selectedDevice.name) : t('All devices')}</span></div>
               <div className="flex justify-between gap-3"><span>{t('Data points')}</span><span className="font-mono text-ink print:text-slate-900">{filteredReadings.length}</span></div>
               <div className="flex justify-between gap-3"><span>{t('Last sample')}</span><span className="font-mono text-ink print:text-slate-900">{t(fmtRelative(summary.latest?.timestamp))}</span></div>
            </CardContent>
          </Card>
          <Card className="print:border-slate-300 print:bg-white print:shadow-none">
            <CardHeader>
              <CardTitle className="print:text-slate-900">Sensor interpretation</CardTitle>
            </CardHeader>
            <CardContent className="text-[11px] leading-relaxed text-ink-muted print:text-slate-700">
               {t('Raw ADC is the authoritative measurement in this report. MQ-2 is a broad-response combustible gas and smoke sensor; it does not identify individual gases or provide accurate ppm without installation calibration and validation against a reference instrument.')}
              <div className="mt-3 flex items-start gap-2 rounded border border-warn/25 bg-warn/[0.06] p-2.5 print:border-slate-300 print:bg-slate-50">
                <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-warn print:text-slate-700" />
                 <p>{t('Threshold values are installation-specific and are not universal exposure limits.')}</p>
              </div>
            </CardContent>
          </Card>
        </section>

        <section>
           <h2 className="mb-2 text-sm font-semibold text-ink print:text-slate-900">{t('Monitoring summary')}</h2>
          {series.length === 0 ? (
            <EmptyState compact icon={Radio} title="No stored samples in this period" description="The report intentionally contains no invented history." />
          ) : (
            <div className="overflow-x-auto rounded border border-border print:border-slate-300">
              <table className="w-full text-left text-[10px]">
                <thead className="bg-surface-deep/55 text-ink-faint print:bg-slate-100 print:text-slate-600">
                  <tr>
                     <th className="px-3 py-2 font-medium">{t('Period')}</th>
                     <th className="px-3 py-2 font-medium">{t('Samples')}</th>
                     <th className="px-3 py-2 font-medium">{t('Average ADC')}</th>
                     <th className="px-3 py-2 font-medium">{t('Status')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border print:divide-slate-200">
                  {series.map((point) => (
                    <tr key={point.t}>
                      <td className="px-3 py-2 font-mono text-ink print:text-slate-700">{point.label}</td>
                      <td className="px-3 py-2 font-mono text-ink print:text-slate-700">{point.count}</td>
                      <td className="px-3 py-2 font-mono text-ink print:text-slate-700">{fmtAdc(point.adc)}</td>
                      <td className="px-3 py-2">
                        <Badge variant={point.status === 'danger' ? 'danger' : point.status === 'warning' ? 'warning' : point.status === 'safe' ? 'safe' : 'muted'}>
                          {point.status}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="grid gap-4 lg:grid-cols-2">
          <Card className="print:border-slate-300 print:bg-white print:shadow-none">
            <CardHeader>
              <CardTitle className="print:text-slate-900">Alert history</CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              {filteredAlerts.length === 0 ? (
                 <p className="px-5 pb-5 text-[11px] text-ink-faint print:text-slate-500">{t('No alerts in the selected scope and period.')}</p>
              ) : (
                <div className="divide-y divide-border print:divide-slate-200">
                  {filteredAlerts.slice(0, 20).map((alert) => (
                    <div key={alert.id} className="flex items-start gap-2.5 px-5 py-2.5">
                      <AlertTriangle className={alert.severity === 'critical' ? 'mt-0.5 h-3.5 w-3.5 text-danger print:text-slate-700' : 'mt-0.5 h-3.5 w-3.5 text-warn print:text-slate-700'} />
                      <div className="min-w-0">
                         <p className="text-[10px] font-medium text-ink print:text-slate-900">{t(alert.title)}</p>
                         <p className="mt-0.5 text-[9px] text-ink-faint print:text-slate-600">{fmtDateTime(alert.createdAt)} · {t(alert.status)}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
          <Card className="print:border-slate-300 print:bg-white print:shadow-none">
            <CardHeader>
              <CardTitle className="print:text-slate-900">Incident summary</CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              {filteredIncidents.length === 0 ? (
                 <p className="px-5 pb-5 text-[11px] text-ink-faint print:text-slate-500">{t('No incidents in the selected scope and period.')}</p>
              ) : (
                <div className="divide-y divide-border print:divide-slate-200">
                  {filteredIncidents.slice(0, 20).map((incident) => (
                    <div key={incident.id} className="flex items-start gap-2.5 px-5 py-2.5">
                      {incident.status === 'resolved' ? <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 text-safe print:text-slate-700" /> : <ShieldAlert className="mt-0.5 h-3.5 w-3.5 text-danger print:text-slate-700" />}
                      <div className="min-w-0">
                        <p className="text-[10px] font-medium text-ink print:text-slate-900">{incident.reference} · {t(incident.title)}</p>
                         <p className="mt-0.5 text-[9px] text-ink-faint print:text-slate-600">{fmtDateTime(incident.openedAt)} · {t(incident.status)}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </section>

        <footer className="border-t border-border pt-4 text-[9px] leading-relaxed text-ink-faint print:border-slate-300 print:text-slate-500">
           {t('INDUSTRAX report · This document is an operational monitoring record, not a certified gas detection or occupational exposure assessment. Local hardware safety logic remains authoritative if cloud services are unavailable.')}
        </footer>
      </article>
    </div>
  )
}
