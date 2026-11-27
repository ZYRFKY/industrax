import type {
  Alert,
  Calibration,
  Condition,
  Device,
  DeviceThresholds,
  GasStatus,
  Incident,
  OrganizationSettings,
  SensorReading,
} from './types'
import { clamp } from './utils'

export const ADC_MAX = 4095
export const ADC_REFERENCE_VOLTAGE = 3.3

export function adcToVoltage(rawAdc: number): number {
  return Number(((clamp(rawAdc, 0, ADC_MAX) / ADC_MAX) * ADC_REFERENCE_VOLTAGE).toFixed(3))
}

/**
 * Only produces an estimate when a calibration has been recorded against a
 * reference concentration. Otherwise returns null — never a fabricated ppm.
 */
export function estimatePpm(rawAdc: number, calibration: Calibration): number | null {
  if (
    calibration.status !== 'calibrated' ||
    calibration.cleanAirAdc === null ||
    calibration.referenceAdc === null ||
    calibration.referencePpm === null ||
    calibration.referenceAdc <= calibration.cleanAirAdc
  ) {
    return null
  }
  const slope =
    calibration.slope ??
    calibration.referencePpm / (calibration.referenceAdc - calibration.cleanAirAdc)
  const ppm = (rawAdc - calibration.cleanAirAdc) * slope
  return Math.max(0, Math.round(ppm))
}

export function classifyReading(
  rawAdc: number,
  thresholds: DeviceThresholds,
  calibration?: Calibration,
): GasStatus {
  if (!Number.isFinite(rawAdc)) return 'unknown'
  const ppm = calibration ? estimatePpm(rawAdc, calibration) : null
  const dangerByPpm =
    ppm !== null && thresholds.dangerPpm !== null ? ppm >= thresholds.dangerPpm : false
  const warningByPpm =
    ppm !== null && thresholds.warningPpm !== null ? ppm >= thresholds.warningPpm : false

  if (rawAdc >= thresholds.dangerAdc || dangerByPpm) return 'danger'
  if (rawAdc >= thresholds.warningAdc || warningByPpm) return 'warning'
  return 'safe'
}

export function thresholdFor(status: GasStatus, thresholds: DeviceThresholds): number {
  return status === 'danger' ? thresholds.dangerAdc : thresholds.warningAdc
}

export function thresholdLabel(status: GasStatus): string {
  return status === 'danger' ? 'Danger threshold' : 'Warning threshold'
}

export type SensorHealthState = 'healthy' | 'stale' | 'offline' | 'uncalibrated' | 'fault'

export interface SensorHealth {
  state: SensorHealthState
  label: string
  detail: string
}

export function getSensorHealth(
  device: Device,
  latest: SensorReading | null,
  settings: OrganizationSettings,
  now = Date.now(),
): SensorHealth {
  if (device.status === 'offline') {
    return {
      state: 'offline',
      label: 'Device offline',
      detail: device.lastHeartbeat
        ? `No heartbeat for ${Math.round((now - new Date(device.lastHeartbeat).getTime()) / 1000)}s`
        : 'No heartbeat received yet',
    }
  }
  if (!latest) {
    return {
      state: 'fault',
      label: 'No telemetry',
      detail: 'Device is registered but has not published a reading.',
    }
  }
  const age = (now - new Date(latest.timestamp).getTime()) / 1000
  if (age > settings.staleAfterSeconds) {
    return {
      state: 'stale',
      label: 'Stale reading',
      detail: `Last sample is ${Math.round(age)}s old (limit ${settings.staleAfterSeconds}s).`,
    }
  }
  if (latest.calibrationStatus !== 'calibrated') {
    return {
      state: 'uncalibrated',
      label: 'Uncalibrated',
      detail: 'Raw ADC is valid. ppm estimation is disabled until calibration is recorded.',
    }
  }
  return { state: 'healthy', label: 'Sensor healthy', detail: 'Telemetry is current and calibrated.' }
}

export function isStale(
  reading: SensorReading | null | undefined,
  settings: OrganizationSettings,
  now = Date.now(),
): boolean {
  if (!reading) return true
  return (now - new Date(reading.timestamp).getTime()) / 1000 > settings.staleAfterSeconds
}

export function deriveDeviceStatus(
  device: Device,
  latest: SensorReading | null,
  settings: OrganizationSettings,
  now = Date.now(),
): Device['status'] {
  if (!device.lastHeartbeat) return 'offline'
  const heartbeatAge = (now - new Date(device.lastHeartbeat).getTime()) / 1000
  if (heartbeatAge > settings.offlineAfterSeconds) return 'offline'
  if (!latest || isStale(latest, settings, now)) return 'degraded'
  return 'online'
}

const SEVERITY_RANK = { safe: 0, unknown: 0, warning: 1, danger: 2 } as const

export function worstCondition(conditions: Condition[]): Condition {
  if (conditions.length === 0) return 'unknown'
  return conditions.reduce<Condition>((worst, current) => {
    const c = current === 'danger' || current === 'warning' || current === 'safe' ? current : 'safe'
    const w = worst === 'danger' || worst === 'warning' || worst === 'safe' ? worst : 'safe'
    return SEVERITY_RANK[c] > SEVERITY_RANK[w] ? c : w
  }, 'safe')
}

export interface ConditionSummary {
  condition: Condition
  reason: string
  activeDanger: Alert[]
  activeWarning: Alert[]
  offlineDevices: Device[]
}

export function summarizeCondition(
  alerts: Alert[],
  devices: Device[],
  latest: Record<string, SensorReading>,
  settings: OrganizationSettings,
  now = Date.now(),
): ConditionSummary {
  const active = alerts.filter((a) => a.status !== 'resolved')
  const activeDanger = active.filter(
    (a) => a.severity === 'critical' || a.type === 'gas_danger' || a.type === 'sensor_fault',
  )
  const activeWarning = active.filter(
    (a) =>
      !activeDanger.includes(a) &&
      (a.severity === 'warning' ||
        a.type === 'gas_warning' ||
        a.type === 'device_offline' ||
        a.type === 'stale_data'),
  )
  const offlineDevices = devices.filter((d) => {
    const reading = latest[d.id] ?? null
    return deriveDeviceStatus(d, reading, settings, now) === 'offline'
  })

  if (activeDanger.length > 0) {
    return {
      condition: 'danger',
      reason: `${activeDanger.length} critical alert${activeDanger.length > 1 ? 's' : ''} require immediate attention.`,
      activeDanger,
      activeWarning,
      offlineDevices,
    }
  }
  if (activeWarning.length > 0 || offlineDevices.length > 0) {
    const parts: string[] = []
    if (activeWarning.length) parts.push(`${activeWarning.length} active warning${activeWarning.length > 1 ? 's' : ''}`)
    if (offlineDevices.length) parts.push(`${offlineDevices.length} device${offlineDevices.length > 1 ? 's' : ''} offline`)
    return {
      condition: 'warning',
      reason: `${parts.join(' · ')}. Monitoring continues.`,
      activeDanger,
      activeWarning,
      offlineDevices,
    }
  }
  if (devices.length === 0) {
    return {
      condition: 'unknown',
      reason: 'No devices registered in this organization yet.',
      activeDanger,
      activeWarning,
      offlineDevices,
    }
  }
  return {
    condition: 'safe',
    reason: 'All monitored devices report readings below configured thresholds.',
    activeDanger,
    activeWarning,
    offlineDevices,
  }
}

export function openIncidents(incidents: Incident[]): Incident[] {
  return incidents.filter((i) => i.status !== 'resolved')
}

export function alertRequiresIncident(type: Alert['type'], severity: Alert['severity']): boolean {
  return severity === 'critical' || type === 'gas_danger' || type === 'sensor_fault'
}

export function formatAdcWithUnit(rawAdc: number | null): string {
  return rawAdc === null ? '—' : `${Math.round(rawAdc).toLocaleString('en-US')} ADC`
}
