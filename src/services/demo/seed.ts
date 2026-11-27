import { DEMO_ORG_ID } from '@/lib/constants'
import { adcToVoltage, classifyReading, estimatePpm } from '@/lib/safety'
import type {
  ActivityLog,
  Alert,
  AlertNote,
  AppNotification,
  Calibration,
  CommandLog,
  Device,
  DeviceCommand,
  DeviceHeartbeat,
  Facility,
  Incident,
  NotificationCategory,
  NotificationPreferences,
  Organization,
  OrganizationMember,
  Profile,
  SensorReading,
} from '@/lib/types'
import { mulberry32, uid } from '@/lib/utils'

export const DEMO_STATE_VERSION = 4

export interface DemoState {
  version: number
  seededAt: string
  organizations: Organization[]
  profiles: Profile[]
  members: OrganizationMember[]
  credentials: Record<string, { userId: string; email: string; passwordHash: string }>
  verificationTokens: Record<string, { userId: string; email: string; expiresAt: string }>
  resetTokens: Record<string, { userId: string; expiresAt: string }>
  facilities: Facility[]
  devices: Device[]
  readings: SensorReading[]
  alerts: Alert[]
  incidents: Incident[]
  commands: DeviceCommand[]
  commandLogs: CommandLog[]
  heartbeats: DeviceHeartbeat[]
  activity: ActivityLog[]
  notifications: AppNotification[]
  notificationPrefs: Record<string, NotificationPreferences>
}

const iso = (ms: number) => new Date(ms).toISOString()
const minutes = (n: number) => n * 60_000
const hours = (n: number) => n * 3_600_000
const days = (n: number) => n * 86_400_000

const uncalibrated = (): Calibration => ({
  status: 'uncalibrated',
  cleanAirAdc: null,
  referencePpm: null,
  referenceAdc: null,
  slope: null,
  calibratedAt: null,
  calibratedBy: null,
  notes: null,
})

function calibrated(): Calibration {
  const cleanAirAdc = 820
  const referenceAdc = 2400
  const referencePpm = 1000
  return {
    status: 'calibrated',
    cleanAirAdc,
    referenceAdc,
    referencePpm,
    slope: referencePpm / (referenceAdc - cleanAirAdc),
    calibratedAt: iso(Date.now() - days(9)),
    calibratedBy: 'Amara Okafor',
    notes: 'Bench calibration against reference mixture. Validated for this installation only.',
  }
}

interface DeviceSeed {
  device: Omit<Device, 'lastHeartbeat' | 'lastReadingAt' | 'status'>
  baseline: number
  /** stop generating readings this many minutes before now (offline/stale devices) */
  stopMinutesAgo?: number
  heartbeatMinutesAgo?: number
  events?: { atHoursAgo: number; widthHours: number; peak: number }[]
  latestLift?: number
}

export function createSeedState(passwordHash: string): DemoState {
  const now = Date.now()
  const seededAt = iso(now)
  const rand = mulberry32(20261127)

  const organization: Organization = {
    id: DEMO_ORG_ID,
    name: 'Northbridge Industrial Works',
    slug: 'northbridge-industrial',
    plan: 'industrial',
    mode: 'demo',
    createdAt: iso(now - days(180)),
    settings: {
      defaultWarningAdc: 1800,
      defaultDangerAdc: 2600,
      staleAfterSeconds: 180,
      offlineAfterSeconds: 300,
      commandTimeoutSeconds: 30,
      dataRetentionDays: 90,
      timezone: 'UTC',
      safetyContactEmail: 'safety@northbridge.demo',
    },
  }

  const facilities: Facility[] = [
    {
      id: 'fac_prod',
      organizationId: DEMO_ORG_ID,
      name: 'Production Area',
      code: 'PRD-A',
      type: 'production',
      location: 'Building 1 · Line A',
      description: 'Primary assembly line with solvent-based cleaning station.',
      createdAt: iso(now - days(170)),
      updatedAt: iso(now - days(12)),
    },
    {
      id: 'fac_chem',
      organizationId: DEMO_ORG_ID,
      name: 'Chemical Storage',
      code: 'CHM-01',
      type: 'chemical_storage',
      location: 'Building 2 · Store room',
      description: 'Ventilated storage for approved solvents and process chemicals.',
      createdAt: iso(now - days(168)),
      updatedAt: iso(now - days(20)),
    },
    {
      id: 'fac_wh',
      organizationId: DEMO_ORG_ID,
      name: 'Warehouse',
      code: 'WHS-N',
      type: 'warehouse',
      location: 'Building 3 · North bay',
      description: 'Finished goods warehouse with battery charging bay.',
      createdAt: iso(now - days(160)),
      updatedAt: iso(now - days(31)),
    },
    {
      id: 'fac_work',
      organizationId: DEMO_ORG_ID,
      name: 'Mechanical Workshop',
      code: 'WRK-02',
      type: 'workshop',
      location: 'Building 1 · Ground floor',
      description: 'Maintenance workshop with welding and cutting operations.',
      createdAt: iso(now - days(150)),
      updatedAt: iso(now - days(6)),
    },
    {
      id: 'fac_util',
      organizationId: DEMO_ORG_ID,
      name: 'Utility Room',
      code: 'UTL-01',
      type: 'utility',
      location: 'Building 2 · Basement',
      description: 'Boiler and compressor room. Restricted access.',
      createdAt: iso(now - days(140)),
      updatedAt: iso(now - days(40)),
    },
  ]

  const deviceSeeds: DeviceSeed[] = [
    {
      device: {
        id: 'dev_001',
        organizationId: DEMO_ORG_ID,
        facilityId: 'fac_prod',
        deviceId: 'INDX-ESP32-001',
        name: 'Line A Gas Monitor',
        hardwareType: 'ESP32-WROOM-32',
        sensorType: 'MQ-2',
        location: 'Line A · extraction hood, 2.4 m',
        description:
          'Monitors combustible gas and smoke near the solvent cleaning station. Local buzzer and relay interlock operate independently of the cloud.',
        firmwareVersion: '1.4.2',
        installationDate: iso(now - days(120)),
        calibration: uncalibrated(),
        thresholds: { warningAdc: 1800, dangerAdc: 2600, warningPpm: null, dangerPpm: null },
        source: 'demo',
        active: true,
        actuatorState: { auxiliaryFan: 'OFF', statusLed: 'ON' },
        sampleIntervalSeconds: 10,
        createdAt: iso(now - days(120)),
        updatedAt: iso(now - days(3)),
      },
      baseline: 770,
      events: [
        { atHoursAgo: 52, widthHours: 2, peak: 2860 },
        { atHoursAgo: 5, widthHours: 2, peak: 1980 },
      ],
    },
    {
      device: {
        id: 'dev_002',
        organizationId: DEMO_ORG_ID,
        facilityId: 'fac_chem',
        deviceId: 'INDX-ESP32-002',
        name: 'Chemical Store Monitor',
        hardwareType: 'ESP32-WROOM-32',
        sensorType: 'MQ-2',
        location: 'Chemical store · north wall vent',
        description:
          'Calibrated against a reference mixture for this installation. Estimates are indicative and not a replacement for certified detection.',
        firmwareVersion: '1.4.2',
        installationDate: iso(now - days(110)),
        calibration: calibrated(),
        thresholds: {
          warningAdc: 1500,
          dangerAdc: 2300,
          warningPpm: 300,
          dangerPpm: 800,
        },
        source: 'demo',
        active: true,
        actuatorState: { auxiliaryFan: 'OFF', statusLed: 'ON' },
        sampleIntervalSeconds: 15,
        createdAt: iso(now - days(110)),
        updatedAt: iso(now - days(9)),
      },
      baseline: 905,
      events: [{ atHoursAgo: 27, widthHours: 3, peak: 1620 }],
    },
    {
      device: {
        id: 'dev_003',
        organizationId: DEMO_ORG_ID,
        facilityId: 'fac_wh',
        deviceId: 'INDX-ESP32-003',
        name: 'Warehouse North Monitor',
        hardwareType: 'ESP32-WROOM-32',
        sensorType: 'MQ-2',
        location: 'Warehouse north bay · charging area',
        description: 'Battery charging bay monitoring. Device currently unreachable.',
        firmwareVersion: '1.3.9',
        installationDate: iso(now - days(95)),
        calibration: uncalibrated(),
        thresholds: { warningAdc: 1800, dangerAdc: 2600, warningPpm: null, dangerPpm: null },
        source: 'demo',
        active: true,
        actuatorState: { auxiliaryFan: 'OFF', statusLed: 'OFF' },
        sampleIntervalSeconds: 30,
        createdAt: iso(now - days(95)),
        updatedAt: iso(now - days(2)),
      },
      baseline: 640,
      stopMinutesAgo: 52,
      heartbeatMinutesAgo: 47,
    },
    {
      device: {
        id: 'dev_004',
        organizationId: DEMO_ORG_ID,
        facilityId: 'fac_work',
        deviceId: 'INDX-ESP32-004',
        name: 'Workshop Bench Monitor',
        hardwareType: 'ESP32-WROOM-32',
        sensorType: 'MQ-2',
        location: 'Workshop · welding bench 2',
        description: 'Portable bench monitor for hot-work permit supervision.',
        firmwareVersion: '1.4.2',
        installationDate: iso(now - days(60)),
        calibration: uncalibrated(),
        thresholds: { warningAdc: 2000, dangerAdc: 2900, warningPpm: null, dangerPpm: null },
        source: 'demo',
        active: true,
        actuatorState: { auxiliaryFan: 'OFF', statusLed: 'ON' },
        sampleIntervalSeconds: 10,
        createdAt: iso(now - days(60)),
        updatedAt: iso(now - days(1)),
      },
      baseline: 1180,
      latestLift: 960,
    },
    {
      device: {
        id: 'dev_005',
        organizationId: DEMO_ORG_ID,
        facilityId: 'fac_util',
        deviceId: 'INDX-ESP32-005',
        name: 'Utility Room Monitor',
        hardwareType: 'ESP32-WROOM-32',
        sensorType: 'MQ-2',
        location: 'Utility room · compressor enclosure',
        description: 'Restricted-area monitor. Telemetry currently delayed.',
        firmwareVersion: '1.4.1',
        installationDate: iso(now - days(45)),
        calibration: uncalibrated(),
        thresholds: { warningAdc: 1700, dangerAdc: 2500, warningPpm: null, dangerPpm: null },
        source: 'demo',
        active: true,
        actuatorState: { auxiliaryFan: 'OFF', statusLed: 'ON' },
        sampleIntervalSeconds: 30,
        createdAt: iso(now - days(45)),
        updatedAt: iso(now - days(4)),
      },
      baseline: 730,
      stopMinutesAgo: 26,
      heartbeatMinutesAgo: 0.3,
    },
  ]

  const devices: Device[] = []
  const readings: SensorReading[] = []
  const heartbeats: DeviceHeartbeat[] = []
  const events: { at: number; type: 'gas_warning' | 'gas_danger'; device: Device; reading: SensorReading; threshold: number }[] = []

  for (const seed of deviceSeeds) {
    const base = seed.device
    const cutoff = now - minutes(seed.stopMinutesAgo ?? 0)
    const timestamps: number[] = []
    for (let t = now - days(7); t < cutoff - hours(3); t += hours(1)) timestamps.push(t)
    const liveStart = Math.max(now - hours(3), now - days(7))
    for (let t = liveStart; t < cutoff; t += minutes(2)) timestamps.push(t)
    timestamps.push(cutoff)

    let last: SensorReading | null = null
    for (const ts of timestamps) {
      let value = seed.baseline + Math.sin((ts / hours(1)) * 0.35) * 28 + (rand() - 0.5) * 46
      for (const ev of seed.events ?? []) {
        const eventCenter = now - hours(ev.atHoursAgo)
        const distance = Math.abs(ts - eventCenter) / hours(ev.widthHours)
        if (distance < 1) {
          value += (ev.peak - seed.baseline) * (1 - distance)
        }
      }
      if (seed.latestLift) {
        const rampStart = now - hours(2)
        if (ts >= rampStart) {
          value += seed.latestLift * Math.min(1, (ts - rampStart) / hours(1.5))
        }
      }
      const rawAdc = Math.round(Math.min(4095, Math.max(180, value)))
      const status = classifyReading(rawAdc, base.thresholds, base.calibration)
      const reading: SensorReading = {
        id: uid('rdg'),
        organizationId: DEMO_ORG_ID,
        deviceId: base.id,
        facilityId: base.facilityId,
        sensorType: base.sensorType,
        rawAdc,
        voltage: adcToVoltage(rawAdc),
        estimatedPpm: estimatePpm(rawAdc, base.calibration),
        gasType: 'combustible_gas',
        status,
        temperature: null,
        humidity: null,
        calibrationStatus: base.calibration.status,
        source: 'demo',
        timestamp: iso(ts),
        receivedAt: iso(ts + 900),
        dedupeKey: `${base.deviceId}:${ts}`,
      }
      readings.push(reading)
      last = reading
      if (status === 'danger' || status === 'warning') {
        const existing = events.find(
          (e) => e.device.id === base.id && Math.abs(e.at - ts) < hours(1),
        )
        if (!existing) {
          events.push({
            at: ts,
            type: status === 'danger' ? 'gas_danger' : 'gas_warning',
            device: { ...base, status: 'online', lastHeartbeat: iso(ts), lastReadingAt: iso(ts) },
            reading,
            threshold: status === 'danger' ? base.thresholds.dangerAdc : base.thresholds.warningAdc,
          })
        }
      }
    }

    const heartbeatAt = now - minutes(seed.heartbeatMinutesAgo ?? 0.2)
    const status = (seed.stopMinutesAgo ?? 0) > 5 ? 'offline' : seed.device.id === 'dev_005' ? 'degraded' : 'online'
    devices.push({
      ...base,
      status,
      lastHeartbeat: iso(heartbeatAt),
      lastReadingAt: last?.timestamp ?? null,
    })
    heartbeats.push({
      id: uid('hbt'),
      deviceId: base.id,
      organizationId: DEMO_ORG_ID,
      at: iso(heartbeatAt),
      rssi: -55 - Math.round(rand() * 18),
      uptimeSeconds: Math.round((now - (now - days(12))) / 1000),
      firmwareVersion: base.firmwareVersion,
      source: 'demo',
    })
  }

  const latestByDevice = new Map<string, SensorReading>()
  for (const reading of readings) {
    const existing = latestByDevice.get(reading.deviceId)
    if (!existing || reading.timestamp > existing.timestamp) latestByDevice.set(reading.deviceId, reading)
  }

  const profiles: Profile[] = [
    {
      id: 'usr_admin',
      fullName: 'Amara Okafor',
      email: 'admin@industrax.demo',
      avatarUrl: null,
      organizationId: DEMO_ORG_ID,
      jobTitle: 'Plant Safety Manager',
      role: 'ORG_ADMIN',
      emailVerified: true,
      createdAt: iso(now - days(180)),
      lastActiveAt: iso(now - minutes(2)),
    },
    {
      id: 'usr_operator',
      fullName: 'Daniel Reyes',
      email: 'operator@industrax.demo',
      avatarUrl: null,
      organizationId: DEMO_ORG_ID,
      jobTitle: 'Control Room Operator',
      role: 'OPERATOR',
      emailVerified: true,
      createdAt: iso(now - days(150)),
      lastActiveAt: iso(now - minutes(9)),
    },
    {
      id: 'usr_viewer',
      fullName: 'Priya Nair',
      email: 'viewer@industrax.demo',
      avatarUrl: null,
      organizationId: DEMO_ORG_ID,
      jobTitle: 'EHS Auditor',
      role: 'VIEWER',
      emailVerified: true,
      createdAt: iso(now - days(120)),
      lastActiveAt: iso(now - hours(5)),
    },
    {
      id: 'usr_root',
      fullName: 'Platform Root',
      email: 'root@industrax.demo',
      avatarUrl: null,
      organizationId: DEMO_ORG_ID,
      jobTitle: 'Platform Administrator',
      role: 'SUPER_ADMIN',
      emailVerified: true,
      createdAt: iso(now - days(200)),
      lastActiveAt: iso(now - hours(1)),
    },
    {
      id: 'usr_maint',
      fullName: 'Marcus Lindqvist',
      email: 'marcus@northbridge.demo',
      avatarUrl: null,
      organizationId: DEMO_ORG_ID,
      jobTitle: 'Maintenance Technician',
      role: 'OPERATOR',
      emailVerified: true,
      createdAt: iso(now - days(90)),
      lastActiveAt: iso(now - hours(26)),
    },
    {
      id: 'usr_audit',
      fullName: 'Sofia Alvarez',
      email: 'sofia@northbridge.demo',
      avatarUrl: null,
      organizationId: DEMO_ORG_ID,
      jobTitle: 'Compliance Analyst',
      role: 'VIEWER',
      emailVerified: true,
      createdAt: iso(now - days(30)),
      lastActiveAt: iso(now - days(3)),
    },
  ]

  const members: OrganizationMember[] = profiles.map((p, index) => ({
    id: `mem_${p.id}`,
    organizationId: DEMO_ORG_ID,
    userId: p.id,
    fullName: p.fullName,
    email: p.email,
    jobTitle: p.jobTitle,
    role: p.role,
    status: index === 5 ? 'invited' : 'active',
    joinedAt: p.createdAt,
    lastActiveAt: p.lastActiveAt,
  }))

  const credentials: DemoState['credentials'] = {}
  for (const p of profiles) {
    credentials[p.email] = { userId: p.id, email: p.email, passwordHash }
  }

  const alertNote = (authorId: string, authorName: string, body: string, at: number): AlertNote => ({
    id: uid('note'),
    authorId,
    authorName,
    body,
    createdAt: iso(at),
  })

  const alerts: Alert[] = [
    {
      id: 'alt_offline_003',
      organizationId: DEMO_ORG_ID,
      deviceId: 'dev_003',
      facilityId: 'fac_wh',
      type: 'device_offline',
      severity: 'warning',
      status: 'new',
      title: 'Device offline — Warehouse North Monitor',
      message:
        'No heartbeat received from INDX-ESP32-003 for 47 minutes. Local alarm logic continues to run on the device.',
      readingId: null,
      readingValue: null,
      thresholdValue: null,
      source: 'system',
      createdAt: iso(now - minutes(45)),
      acknowledgedAt: null,
      acknowledgedBy: null,
      resolvedAt: null,
      resolvedBy: null,
      notes: [],
    },
    {
      id: 'alt_stale_005',
      organizationId: DEMO_ORG_ID,
      deviceId: 'dev_005',
      facilityId: 'fac_util',
      type: 'stale_data',
      severity: 'warning',
      status: 'new',
      title: 'Stale telemetry — Utility Room Monitor',
      message:
        'The device heartbeat is current but the last sensor sample is older than the 180s freshness limit.',
      readingId: latestByDevice.get('dev_005')?.id ?? null,
      readingValue: latestByDevice.get('dev_005')?.rawAdc ?? null,
      thresholdValue: null,
      source: 'system',
      createdAt: iso(now - minutes(12)),
      acknowledgedAt: null,
      acknowledgedBy: null,
      resolvedAt: null,
      resolvedBy: null,
      notes: [],
    },
    {
      id: 'alt_warn_004',
      organizationId: DEMO_ORG_ID,
      deviceId: 'dev_004',
      facilityId: 'fac_work',
      type: 'gas_warning',
      severity: 'warning',
      status: 'new',
      title: 'Gas warning — Workshop Bench Monitor',
      message:
        'Raw reading 2,120 ADC exceeds the device warning threshold of 2,000 ADC. Sensor is uncalibrated; ppm is not reported.',
      readingId: latestByDevice.get('dev_004')?.id ?? null,
      readingValue: latestByDevice.get('dev_004')?.rawAdc ?? null,
      thresholdValue: 2000,
      source: 'demo',
      createdAt: iso(now - minutes(8)),
      acknowledgedAt: null,
      acknowledgedBy: null,
      resolvedAt: null,
      resolvedBy: null,
      notes: [],
    },
    {
      id: 'alt_warn_002',
      organizationId: DEMO_ORG_ID,
      deviceId: 'dev_002',
      facilityId: 'fac_chem',
      type: 'gas_warning',
      severity: 'warning',
      status: 'acknowledged',
      title: 'Gas warning — Chemical Store Monitor',
      message:
        'Raw reading exceeded the 1,500 ADC warning threshold during a drum transfer. Estimated concentration 476 ppm (calibrated approximation).',
      readingId: null,
      readingValue: 1572,
      thresholdValue: 1500,
      source: 'demo',
      createdAt: iso(now - hours(27)),
      acknowledgedAt: iso(now - hours(26.6)),
      acknowledgedBy: 'Daniel Reyes',
      resolvedAt: null,
      resolvedBy: null,
      notes: [
        alertNote(
          'usr_operator',
          'Daniel Reyes',
          'Transfer completed and local extraction confirmed running. Monitoring the trend before resolving.',
          now - hours(26.6),
        ),
      ],
    },
    {
      id: 'alt_danger_001',
      organizationId: DEMO_ORG_ID,
      deviceId: 'dev_001',
      facilityId: 'fac_prod',
      type: 'gas_danger',
      severity: 'critical',
      status: 'resolved',
      title: 'Critical gas alert — Line A Gas Monitor',
      message:
        'Raw reading 2,860 ADC exceeded the 2,600 ADC danger threshold during line purge. Local alarm and interlock activated independently.',
      readingId: null,
      readingValue: 2860,
      thresholdValue: 2600,
      source: 'demo',
      createdAt: iso(now - hours(52)),
      acknowledgedAt: iso(now - hours(51.8)),
      acknowledgedBy: 'Amara Okafor',
      resolvedAt: iso(now - hours(49)),
      resolvedBy: 'Amara Okafor',
      notes: [
        alertNote(
          'usr_admin',
          'Amara Okafor',
          'Line stopped, area ventilated and verified with handheld detector before restart.',
          now - hours(49),
        ),
      ],
    },
    {
      id: 'alt_warn_001',
      organizationId: DEMO_ORG_ID,
      deviceId: 'dev_001',
      facilityId: 'fac_prod',
      type: 'gas_warning',
      severity: 'warning',
      status: 'resolved',
      title: 'Gas warning — Line A Gas Monitor',
      message: 'Raw reading 1,980 ADC exceeded the 1,800 ADC warning threshold.',
      readingId: null,
      readingValue: 1980,
      thresholdValue: 1800,
      source: 'demo',
      createdAt: iso(now - hours(5)),
      acknowledgedAt: iso(now - hours(4.9)),
      acknowledgedBy: 'Daniel Reyes',
      resolvedAt: iso(now - hours(4)),
      resolvedBy: 'Daniel Reyes',
      notes: [
        alertNote('usr_operator', 'Daniel Reyes', 'Extraction fan verified. Readings returned to baseline.', now - hours(4)),
      ],
    },
    {
      id: 'alt_cmd_003',
      organizationId: DEMO_ORG_ID,
      deviceId: 'dev_003',
      facilityId: 'fac_wh',
      type: 'command_failed',
      severity: 'warning',
      status: 'resolved',
      title: 'Command timed out — INDX-ESP32-003',
      message: 'Diagnostic self-test was not acknowledged within the 30s command window.',
      readingId: null,
      readingValue: null,
      thresholdValue: null,
      source: 'system',
      createdAt: iso(now - hours(1)),
      acknowledgedAt: null,
      acknowledgedBy: null,
      resolvedAt: iso(now - minutes(40)),
      resolvedBy: 'Amara Okafor',
      notes: [],
    },
  ]

  const incidents: Incident[] = [
    {
      id: 'inc_001',
      organizationId: DEMO_ORG_ID,
      alertId: 'alt_danger_001',
      deviceId: 'dev_001',
      facilityId: 'fac_prod',
      reference: 'INC-2026-0142',
      title: 'Solvent vapour release during line purge',
      summary:
        'MQ-2 raw reading crossed the danger threshold during a purge cycle. Local alarm operated and the line was stopped by the operator.',
      severity: 'critical',
      status: 'resolved',
      openedAt: iso(now - hours(52)),
      closedAt: iso(now - hours(49)),
      ownerId: 'usr_admin',
      ownerName: 'Amara Okafor',
      operatorNotes:
        'Area made safe. Handheld detector confirmed clearance before restart. Extraction duct inspected.',
      rootCause: 'Purge valve sequencing error released vapour into the hood before extraction ramped up.',
      correctiveAction:
        'Valve timing adjusted by maintenance. Permit checklist updated. Recurrence review scheduled.',
      timeline: [
        {
          id: uid('tl'),
          at: iso(now - hours(52)),
          actor: 'System',
          action: 'Incident opened',
          detail: 'Critical gas alert crossed 2,600 ADC on INDX-ESP32-001.',
        },
        {
          id: uid('tl'),
          at: iso(now - hours(51.8)),
          actor: 'Amara Okafor',
          action: 'Alert acknowledged',
          detail: 'Line stopped and local extraction verified.',
        },
        {
          id: uid('tl'),
          at: iso(now - hours(49)),
          actor: 'Amara Okafor',
          action: 'Incident resolved',
          detail: 'Clearance verified with handheld detector. Root cause documented.',
        },
      ],
    },
    {
      id: 'inc_002',
      organizationId: DEMO_ORG_ID,
      alertId: 'alt_warn_004',
      deviceId: 'dev_004',
      facilityId: 'fac_work',
      reference: 'INC-2026-0151',
      title: 'Elevated readings at welding bench',
      summary:
        'Sustained raw ADC increase above the workshop warning threshold during hot-work activity. Under investigation.',
      severity: 'warning',
      status: 'investigating',
      openedAt: iso(now - minutes(8)),
      closedAt: null,
      ownerId: 'usr_operator',
      ownerName: 'Daniel Reyes',
      operatorNotes: 'Checking local extraction and hot-work permit. Sensor is uncalibrated; raw ADC is the only valid signal.',
      rootCause: '',
      correctiveAction: '',
      timeline: [
        {
          id: uid('tl'),
          at: iso(now - minutes(8)),
          actor: 'System',
          action: 'Incident opened',
          detail: 'Gas warning alert created for INDX-ESP32-004.',
        },
        {
          id: uid('tl'),
          at: iso(now - minutes(6)),
          actor: 'Daniel Reyes',
          action: 'Assigned',
          detail: 'Incident assigned to control room operator.',
        },
      ],
    },
    {
      id: 'inc_003',
      organizationId: DEMO_ORG_ID,
      alertId: 'alt_warn_002',
      deviceId: 'dev_002',
      facilityId: 'fac_chem',
      reference: 'INC-2026-0150',
      title: 'Drum transfer vapour spike',
      summary: 'Short vapour spike during an approved solvent transfer. Extraction verified, readings returning to baseline.',
      severity: 'warning',
      status: 'resolved',
      openedAt: iso(now - hours(27)),
      closedAt: iso(now - hours(25)),
      ownerId: 'usr_operator',
      ownerName: 'Daniel Reyes',
      operatorNotes: 'Transfer completed. Calibrated estimate peaked at 476 ppm, below the 800 ppm danger threshold.',
      rootCause: 'Expected transient during open drum transfer.',
      correctiveAction: 'Transfer procedure reaffirmed; lid kept closed between decants.',
      timeline: [
        {
          id: uid('tl'),
          at: iso(now - hours(27)),
          actor: 'System',
          action: 'Incident opened',
          detail: 'Warning threshold exceeded.',
        },
        {
          id: uid('tl'),
          at: iso(now - hours(25)),
          actor: 'Daniel Reyes',
          action: 'Incident resolved',
          detail: 'Transfer complete, extraction verified.',
        },
      ],
    },
  ]

  const commands: DeviceCommand[] = [
    {
      id: 'cmd_001',
      organizationId: DEMO_ORG_ID,
      deviceId: 'dev_001',
      command: 'SET_AUX_FAN_STATE',
      value: 'ON',
      requestedBy: 'usr_admin',
      requestedByName: 'Amara Okafor',
      status: 'executed',
      timestamp: iso(now - hours(3)),
      sentAt: iso(now - hours(3)),
      acknowledgedAt: iso(now - hours(3) + 2400),
      executedAt: iso(now - hours(3) + 4200),
      completedAt: iso(now - hours(3) + 4200),
      timeoutAt: iso(now - hours(3) + 30_000),
      failureReason: null,
      requiresConfirmation: true,
      source: 'demo',
      mqttTopic: `industrax/${DEMO_ORG_ID}/INDX-ESP32-001/commands`,
    },
    {
      id: 'cmd_002',
      organizationId: DEMO_ORG_ID,
      deviceId: 'dev_001',
      command: 'SET_AUX_FAN_STATE',
      value: 'OFF',
      requestedBy: 'usr_operator',
      requestedByName: 'Daniel Reyes',
      status: 'executed',
      timestamp: iso(now - hours(2)),
      sentAt: iso(now - hours(2)),
      acknowledgedAt: iso(now - hours(2) + 1900),
      executedAt: iso(now - hours(2) + 3600),
      completedAt: iso(now - hours(2) + 3600),
      timeoutAt: iso(now - hours(2) + 30_000),
      failureReason: null,
      requiresConfirmation: true,
      source: 'demo',
      mqttTopic: `industrax/${DEMO_ORG_ID}/INDX-ESP32-001/commands`,
    },
    {
      id: 'cmd_003',
      organizationId: DEMO_ORG_ID,
      deviceId: 'dev_003',
      command: 'REQUEST_SELF_TEST',
      value: 'RUN',
      requestedBy: 'usr_admin',
      requestedByName: 'Amara Okafor',
      status: 'timed_out',
      timestamp: iso(now - hours(1)),
      sentAt: iso(now - hours(1)),
      acknowledgedAt: null,
      executedAt: null,
      completedAt: iso(now - hours(1) + 30_000),
      timeoutAt: iso(now - hours(1) + 30_000),
      failureReason: 'No acknowledgment received within 30 seconds. Device is offline.',
      requiresConfirmation: false,
      source: 'demo',
      mqttTopic: `industrax/${DEMO_ORG_ID}/INDX-ESP32-003/commands`,
    },
    {
      id: 'cmd_004',
      organizationId: DEMO_ORG_ID,
      deviceId: 'dev_002',
      command: 'SET_STATUS_LED_STATE',
      value: 'ON',
      requestedBy: 'usr_operator',
      requestedByName: 'Daniel Reyes',
      status: 'executed',
      timestamp: iso(now - hours(5)),
      sentAt: iso(now - hours(5)),
      acknowledgedAt: iso(now - hours(5) + 1400),
      executedAt: iso(now - hours(5) + 2200),
      completedAt: iso(now - hours(5) + 2200),
      timeoutAt: iso(now - hours(5) + 30_000),
      failureReason: null,
      requiresConfirmation: false,
      source: 'demo',
      mqttTopic: `industrax/${DEMO_ORG_ID}/INDX-ESP32-002/commands`,
    },
  ]

  const commandLogs: CommandLog[] = commands.flatMap((c) => [
    {
      id: uid('clog'),
      commandId: c.id,
      organizationId: DEMO_ORG_ID,
      at: c.timestamp,
      level: 'info' as const,
      message: `Command ${c.command} queued by ${c.requestedByName}.`,
      actor: c.requestedByName,
    },
    {
      id: uid('clog'),
      commandId: c.id,
      organizationId: DEMO_ORG_ID,
      at: c.sentAt ?? c.timestamp,
      level: 'info' as const,
      message: `Published to ${c.mqttTopic}.`,
      actor: 'MQTT adapter',
    },
    ...(c.status === 'timed_out'
      ? [
          {
            id: uid('clog'),
            commandId: c.id,
            organizationId: DEMO_ORG_ID,
            at: c.completedAt ?? c.timestamp,
            level: 'error' as const,
            message: 'Command timed out before device acknowledgment.',
            actor: 'Command supervisor',
          },
        ]
      : [
          {
            id: uid('clog'),
            commandId: c.id,
            organizationId: DEMO_ORG_ID,
            at: c.executedAt ?? c.timestamp,
            level: 'info' as const,
            message: `Device acknowledged and reported execution (${c.value}).`,
            actor: 'Device',
          },
        ]),
  ])

  const activity: ActivityLog[] = [
    {
      id: uid('act'),
      organizationId: DEMO_ORG_ID,
      category: 'alert',
      actorId: null,
      actorName: 'Safety engine',
      message: 'Gas warning raised at Workshop Bench Monitor',
      detail: 'Raw ADC 2,120 exceeded the 2,000 warning threshold.',
      at: iso(now - minutes(8)),
      severity: 'warning',
    },
    {
      id: uid('act'),
      organizationId: DEMO_ORG_ID,
      category: 'alert',
      actorId: 'usr_operator',
      actorName: 'Daniel Reyes',
      message: 'Incident INC-2026-0151 opened',
      detail: 'Assigned to control room for investigation.',
      at: iso(now - minutes(6)),
      severity: 'warning',
    },
    {
      id: uid('act'),
      organizationId: DEMO_ORG_ID,
      category: 'device',
      actorId: null,
      actorName: 'Heartbeat monitor',
      message: 'INDX-ESP32-003 went offline',
      detail: 'No heartbeat for 47 minutes.',
      at: iso(now - minutes(45)),
      severity: 'warning',
    },
    {
      id: uid('act'),
      organizationId: DEMO_ORG_ID,
      category: 'command',
      actorId: 'usr_operator',
      actorName: 'Daniel Reyes',
      message: 'Auxiliary fan set to OFF',
      detail: 'INDX-ESP32-001 acknowledged and executed the command.',
      at: iso(now - hours(2)),
      severity: 'info',
    },
    {
      id: uid('act'),
      organizationId: DEMO_ORG_ID,
      category: 'alert',
      actorId: 'usr_operator',
      actorName: 'Daniel Reyes',
      message: 'Gas warning resolved at Line A',
      detail: 'Extraction verified, readings returned to baseline.',
      at: iso(now - hours(4)),
      severity: 'info',
    },
    {
      id: uid('act'),
      organizationId: DEMO_ORG_ID,
      category: 'command',
      actorId: 'usr_admin',
      actorName: 'Amara Okafor',
      message: 'Self-test command timed out',
      detail: 'INDX-ESP32-003 did not acknowledge within 30s.',
      at: iso(now - hours(1)),
      severity: 'warning',
    },
    {
      id: uid('act'),
      organizationId: DEMO_ORG_ID,
      category: 'team',
      actorId: 'usr_admin',
      actorName: 'Amara Okafor',
      message: 'Sofia Alvarez invited as Viewer',
      detail: 'Pending acceptance of email invitation.',
      at: iso(now - days(3)),
      severity: 'info',
    },
    {
      id: uid('act'),
      organizationId: DEMO_ORG_ID,
      category: 'device',
      actorId: 'usr_admin',
      actorName: 'Amara Okafor',
      message: 'Calibration recorded for Chemical Store Monitor',
      detail: 'Reference 1,000 ppm at 2,400 ADC. Calibration valid for this installation.',
      at: iso(now - days(9)),
      severity: 'info',
    },
    {
      id: uid('act'),
      organizationId: DEMO_ORG_ID,
      category: 'facility',
      actorId: 'usr_admin',
      actorName: 'Amara Okafor',
      message: 'Facility updated — Mechanical Workshop',
      detail: 'Hot-work monitoring notes updated.',
      at: iso(now - days(6)),
      severity: 'info',
    },
    {
      id: uid('act'),
      organizationId: DEMO_ORG_ID,
      category: 'system',
      actorId: null,
      actorName: 'Platform',
      message: 'Demo telemetry pipeline active',
      detail: 'Simulated readings are labelled DEMO and use the production ingestion path.',
      at: iso(now - days(1)),
      severity: 'info',
    },
  ]

  const notification = (
    category: NotificationCategory,
    title: string,
    body: string,
    severity: AppNotification['severity'],
    at: string,
    read: boolean,
    link: string,
    userId: string | null = null,
  ): AppNotification => ({
    id: uid('ntf'),
    organizationId: DEMO_ORG_ID,
    userId,
    category,
    title,
    body,
    link,
    read,
    createdAt: at,
    severity,
  })

  const notifications: AppNotification[] = [
    notification(
      'gas_warning',
      'Gas warning at Workshop Bench Monitor',
      'Raw ADC 2,120 above the 2,000 warning threshold. Uncalibrated sensor.',
      'warning',
      iso(now - minutes(8)),
      false,
      '/app/alerts',
    ),
    notification(
      'device_offline',
      'INDX-ESP32-003 is offline',
      'No heartbeat for 47 minutes. Local alarm logic continues on the device.',
      'warning',
      iso(now - minutes(45)),
      false,
      '/app/devices/dev_003',
    ),
    notification(
      'command',
      'Auxiliary fan command executed',
      'INDX-ESP32-001 acknowledged and executed SET_AUX_FAN_STATE OFF.',
      'info',
      iso(now - hours(2)),
      true,
      '/app/devices/dev_001',
    ),
    notification(
      'gas_danger',
      'Critical gas alert resolved',
      'Line A Gas Monitor returned below threshold. Incident INC-2026-0142 closed.',
      'critical',
      iso(now - hours(49)),
      true,
      '/app/incidents/inc_001',
    ),
    notification(
      'system',
      'Demo workspace loaded',
      'You are viewing simulated telemetry. No physical hardware is connected.',
      'info',
      iso(now - days(1)),
      true,
      '/app/demo',
    ),
  ]

  const notificationPrefs: Record<string, NotificationPreferences> = {}
  for (const p of profiles) {
    notificationPrefs[p.id] = {
      organizationId: DEMO_ORG_ID,
      userId: p.id,
      inApp: true,
      email: true,
      categories: {
        gas_warning: true,
        gas_danger: true,
        device_offline: true,
        device_recovered: true,
        command: p.role !== 'VIEWER',
        system: false,
      },
      quietHoursEnabled: false,
      quietHoursStart: '22:00',
      quietHoursEnd: '06:00',
      digest: 'instant',
    }
  }

  return {
    version: DEMO_STATE_VERSION,
    seededAt,
    organizations: [organization],
    profiles,
    members,
    credentials,
    verificationTokens: {},
    resetTokens: {},
    facilities,
    devices,
    readings: readings.sort((a, b) => a.timestamp.localeCompare(b.timestamp)),
    alerts,
    incidents,
    commands,
    commandLogs,
    heartbeats,
    activity,
    notifications,
    notificationPrefs,
  }
}
