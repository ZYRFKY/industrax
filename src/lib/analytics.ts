import { format, startOfDay, startOfHour, subDays } from 'date-fns'
import type { Alert, Device, DeviceWithFacility, FacilityWithStats, Incident, SensorReading } from '@/lib/types'

export interface SeriesPoint {
  t: number
  label: string
  adc: number
  ppm: number | null
  count: number
  status: 'safe' | 'warning' | 'danger' | 'unknown'
}

const RANK = { safe: 0, unknown: 0, warning: 1, danger: 2 } as const

export function buildSeries(
  readings: SensorReading[],
  bucket: 'minute' | 'hour' | 'day' = 'hour',
): SeriesPoint[] {
  const groups = new Map<number, SensorReading[]>()
  for (const reading of readings) {
    const date = new Date(reading.timestamp)
    const key =
      bucket === 'day'
        ? startOfDay(date).getTime()
        : bucket === 'hour'
          ? startOfHour(date).getTime()
          : Math.floor(date.getTime() / 60_000) * 60_000
    const list = groups.get(key) ?? []
    list.push(reading)
    groups.set(key, list)
  }
  return [...groups.entries()]
    .sort(([a], [b]) => a - b)
    .map(([t, list]) => {
      const adc = Math.round(list.reduce((sum, r) => sum + r.rawAdc, 0) / list.length)
      const ppmValues = list.map((r) => r.estimatedPpm).filter((v): v is number => v !== null)
      const status = list.reduce<SeriesPoint['status']>((worst, r) => {
        const s = r.status === 'unknown' ? 'safe' : r.status
        return RANK[s] > RANK[worst] ? s : worst
      }, 'safe')
      return {
        t,
        label:
          bucket === 'day'
            ? format(new Date(t), 'dd MMM')
            : bucket === 'hour'
              ? format(new Date(t), 'HH:mm')
              : format(new Date(t), 'HH:mm:ss'),
        adc,
        ppm: ppmValues.length ? Math.round(ppmValues.reduce((a, b) => a + b, 0) / ppmValues.length) : null,
        count: list.length,
        status,
      }
    })
}

export interface WeekComparisonPoint {
  label: string
  current: number | null
  previous: number | null
}

export function weeklyComparison(readings: SensorReading[], now = new Date()): WeekComparisonPoint[] {
  const days: WeekComparisonPoint[] = []
  for (let i = 6; i >= 0; i--) {
    const day = startOfDay(subDays(now, i))
    const prev = startOfDay(subDays(now, i + 7))
    const current = readings.filter(
      (r) => startOfDay(new Date(r.timestamp)).getTime() === day.getTime(),
    )
    const previous = readings.filter(
      (r) => startOfDay(new Date(r.timestamp)).getTime() === prev.getTime(),
    )
    days.push({
      label: format(day, 'EEE'),
      current: current.length
        ? Math.round(current.reduce((s, r) => s + r.rawAdc, 0) / current.length)
        : null,
      previous: previous.length
        ? Math.round(previous.reduce((s, r) => s + r.rawAdc, 0) / previous.length)
        : null,
    })
  }
  return days
}

export function alertFrequency(alerts: Alert[], days = 14): { label: string; warning: number; critical: number }[] {
  const now = new Date()
  const result: { label: string; warning: number; critical: number }[] = []
  for (let i = days - 1; i >= 0; i--) {
    const day = startOfDay(subDays(now, i))
    const next = startOfDay(subDays(now, i - 1))
    const inDay = alerts.filter((a) => {
      const t = new Date(a.createdAt).getTime()
      return t >= day.getTime() && t < next.getTime()
    })
    result.push({
      label: format(day, 'dd MMM'),
      warning: inDay.filter((a) => a.severity === 'warning').length,
      critical: inDay.filter((a) => a.severity === 'critical').length,
    })
  }
  return result
}

export function telemetryCoverage(
  devices: DeviceWithFacility[],
  readings: SensorReading[],
  days = 7,
): { name: string; coverage: number; readings: number }[] {
  const now = Date.now()
  const from = now - days * 86_400_000
  const expectedHours = days * 24
  return devices.map((device) => {
    const deviceReadings = readings.filter(
      (r) => r.deviceId === device.id && new Date(r.timestamp).getTime() >= from,
    )
    const hours = new Set(deviceReadings.map((r) => startOfHour(new Date(r.timestamp)).getTime()))
    return {
      name: device.name,
      coverage: Math.min(100, Math.round((hours.size / expectedHours) * 100)),
      readings: deviceReadings.length,
    }
  })
}

export function facilitySafetyStats(
  facilities: FacilityWithStats[],
  alerts: Alert[],
): { name: string; warnings: number; critical: number; devices: number }[] {
  return facilities.map((facility) => {
    const facilityAlerts = alerts.filter((a) => a.facilityId === facility.id)
    return {
      name: facility.name,
      warnings: facilityAlerts.filter((a) => a.severity === 'warning').length,
      critical: facilityAlerts.filter((a) => a.severity === 'critical').length,
      devices: facility.deviceCount,
    }
  })
}

export function incidentDistribution(incidents: Incident[]): { name: string; value: number }[] {
  const open = incidents.filter((i) => i.status === 'open').length
  const investigating = incidents.filter((i) => i.status === 'investigating').length
  const resolved = incidents.filter((i) => i.status === 'resolved').length
  return [
    { name: 'Open', value: open },
    { name: 'Investigating', value: investigating },
    { name: 'Resolved', value: resolved },
  ].filter((entry) => entry.value > 0)
}

export function summarizeReadings(readings: SensorReading[]) {
  if (readings.length === 0) {
    return { count: 0, min: null, max: null, avg: null, latest: null, ppmAvg: null }
  }
  const values = readings.map((r) => r.rawAdc)
  const ppm = readings.map((r) => r.estimatedPpm).filter((v): v is number => v !== null)
  return {
    count: readings.length,
    min: Math.min(...values),
    max: Math.max(...values),
    avg: Math.round(values.reduce((a, b) => a + b, 0) / values.length),
    latest: readings[readings.length - 1],
    ppmAvg: ppm.length ? Math.round(ppm.reduce((a, b) => a + b, 0) / ppm.length) : null,
  }
}

export function filterByPeriod(
  readings: SensorReading[],
  from: Date | null,
  to: Date | null,
): SensorReading[] {
  return readings.filter((r) => {
    const t = new Date(r.timestamp).getTime()
    if (from && t < from.getTime()) return false
    if (to && t > to.getTime()) return false
    return true
  })
}

export function deviceLabelMap(devices: Device[]): Map<string, string> {
  return new Map(devices.map((d) => [d.id, d.name]))
}

export function statusRank(status: string): number {
  return status === 'danger' ? 2 : status === 'warning' ? 1 : 0
}
