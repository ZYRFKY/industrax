export type Role = 'SUPER_ADMIN' | 'ORG_ADMIN' | 'OPERATOR' | 'VIEWER'
export type SystemMode = 'demo' | 'live' | 'disconnected'
export type Condition = 'safe' | 'warning' | 'danger' | 'unknown'

export type GasStatus = 'safe' | 'warning' | 'danger' | 'unknown'
export type DeviceStatus = 'online' | 'offline' | 'degraded'
export type CalibrationStatus = 'uncalibrated' | 'calibrated' | 'expired'

export type ReadingSource = 'demo' | 'hardware'

export interface Organization {
  id: string
  name: string
  slug: string
  plan: 'pilot' | 'industrial' | 'enterprise'
  mode: SystemMode
  createdAt: string
  settings: OrganizationSettings
}

export interface OrganizationSettings {
  defaultWarningAdc: number
  defaultDangerAdc: number
  staleAfterSeconds: number
  offlineAfterSeconds: number
  commandTimeoutSeconds: number
  dataRetentionDays: number
  timezone: string
  safetyContactEmail: string
}

export interface Profile {
  id: string
  fullName: string
  email: string
  avatarUrl: string | null
  organizationId: string | null
  jobTitle: string | null
  role: Role
  emailVerified: boolean
  createdAt: string
  lastActiveAt: string
}

export interface OrganizationMember {
  id: string
  organizationId: string
  userId: string
  fullName: string
  email: string
  jobTitle: string | null
  role: Role
  status: 'active' | 'invited' | 'suspended'
  joinedAt: string
  lastActiveAt: string
}

export type FacilityType =
  | 'production'
  | 'chemical_storage'
  | 'warehouse'
  | 'workshop'
  | 'utility'
  | 'other'

export interface Facility {
  id: string
  organizationId: string
  name: string
  code: string
  type: FacilityType
  location: string
  description: string
  createdAt: string
  updatedAt: string
}

export interface Calibration {
  status: CalibrationStatus
  /** Raw ADC measured in clean air. */
  cleanAirAdc: number | null
  /** Reference concentration used during calibration (ppm). */
  referencePpm: number | null
  /** Raw ADC measured at reference concentration. */
  referenceAdc: number | null
  /** Linear approximation: ppm = max(0, (rawAdc - cleanAirAdc) * slope). */
  slope: number | null
  calibratedAt: string | null
  calibratedBy: string | null
  notes: string | null
}

export interface DeviceThresholds {
  warningAdc: number
  dangerAdc: number
  /** Optional calibrated ppm thresholds. Only evaluated when calibration is active. */
  warningPpm: number | null
  dangerPpm: number | null
}

export interface Device {
  id: string
  organizationId: string
  facilityId: string | null
  deviceId: string
  name: string
  hardwareType: string
  sensorType: string
  location: string
  description: string
  firmwareVersion: string
  installationDate: string
  status: DeviceStatus
  lastHeartbeat: string | null
  lastReadingAt: string | null
  calibration: Calibration
  thresholds: DeviceThresholds
  source: ReadingSource
  active: boolean
  actuatorState: {
    auxiliaryFan: 'ON' | 'OFF'
    statusLed: 'ON' | 'OFF'
  }
  sampleIntervalSeconds: number
  createdAt: string
  updatedAt: string
}

export interface SensorReading {
  id: string
  organizationId: string
  deviceId: string
  facilityId: string | null
  sensorType: string
  rawAdc: number
  voltage: number
  estimatedPpm: number | null
  gasType: string
  status: GasStatus
  temperature: number | null
  humidity: number | null
  calibrationStatus: CalibrationStatus
  source: ReadingSource
  timestamp: string
  receivedAt: string
  dedupeKey: string
}

export type AlertType =
  | 'gas_warning'
  | 'gas_danger'
  | 'device_offline'
  | 'device_recovered'
  | 'stale_data'
  | 'sensor_fault'
  | 'command_failed'
  | 'system'

export type AlertSeverity = 'info' | 'warning' | 'critical'
export type AlertStatus = 'new' | 'acknowledged' | 'resolved'

export interface AlertNote {
  id: string
  authorId: string
  authorName: string
  body: string
  createdAt: string
}

export interface Alert {
  id: string
  organizationId: string
  deviceId: string | null
  facilityId: string | null
  type: AlertType
  severity: AlertSeverity
  status: AlertStatus
  title: string
  message: string
  readingId: string | null
  readingValue: number | null
  thresholdValue: number | null
  source: ReadingSource | 'system'
  createdAt: string
  acknowledgedAt: string | null
  acknowledgedBy: string | null
  resolvedAt: string | null
  resolvedBy: string | null
  notes: AlertNote[]
}

export type IncidentStatus = 'open' | 'investigating' | 'resolved'

export interface IncidentTimelineEntry {
  id: string
  at: string
  actor: string
  action: string
  detail: string
}

export interface Incident {
  id: string
  organizationId: string
  alertId: string | null
  deviceId: string | null
  facilityId: string | null
  reference: string
  title: string
  summary: string
  severity: 'warning' | 'critical'
  status: IncidentStatus
  openedAt: string
  closedAt: string | null
  ownerId: string | null
  ownerName: string | null
  operatorNotes: string
  rootCause: string
  correctiveAction: string
  timeline: IncidentTimelineEntry[]
}

export type CommandName =
  | 'SET_AUX_FAN_STATE'
  | 'SET_STATUS_LED_STATE'
  | 'REQUEST_SELF_TEST'
  | 'SET_SAMPLE_INTERVAL'
  | 'REBOOT_DEVICE'

export type CommandStatus =
  | 'pending'
  | 'sent'
  | 'acknowledged'
  | 'executed'
  | 'failed'
  | 'timed_out'
  | 'cancelled'

export interface DeviceCommand {
  id: string
  organizationId: string
  deviceId: string
  command: CommandName
  value: string
  requestedBy: string
  requestedByName: string
  status: CommandStatus
  timestamp: string
  sentAt: string | null
  acknowledgedAt: string | null
  executedAt: string | null
  completedAt: string | null
  timeoutAt: string
  failureReason: string | null
  requiresConfirmation: boolean
  source: ReadingSource
  mqttTopic: string
}

export interface CommandLog {
  id: string
  commandId: string
  organizationId: string
  at: string
  level: 'info' | 'warn' | 'error'
  message: string
  actor: string
}

export interface DeviceHeartbeat {
  id: string
  deviceId: string
  organizationId: string
  at: string
  rssi: number | null
  uptimeSeconds: number | null
  firmwareVersion: string
  source: ReadingSource
}

export interface ActivityLog {
  id: string
  organizationId: string
  category: 'alert' | 'device' | 'command' | 'auth' | 'system' | 'facility' | 'team'
  actorId: string | null
  actorName: string
  message: string
  detail: string
  at: string
  severity: 'info' | 'warning' | 'critical'
}

export type NotificationCategory =
  | 'gas_warning'
  | 'gas_danger'
  | 'device_offline'
  | 'device_recovered'
  | 'command'
  | 'system'

export interface AppNotification {
  id: string
  organizationId: string
  userId: string | null
  category: NotificationCategory
  title: string
  body: string
  link: string | null
  read: boolean
  createdAt: string
  severity: AlertSeverity
}

export interface NotificationPreferences {
  organizationId: string
  userId: string
  inApp: boolean
  email: boolean
  categories: Record<NotificationCategory, boolean>
  quietHoursEnabled: boolean
  quietHoursStart: string
  quietHoursEnd: string
  digest: 'instant' | 'hourly' | 'daily'
}

export interface CalibrationInput {
  cleanAirAdc: number
  referenceAdc: number
  referencePpm: number
  notes?: string
}

export interface CreateDeviceInput {
  deviceId: string
  name: string
  facilityId: string
  hardwareType: string
  sensorType: string
  location: string
  description: string
  firmwareVersion: string
  installationDate: string
  warningAdc: number
  dangerAdc: number
}

export interface TelemetryPayload {
  device_id: string
  sensor_type: string
  raw_adc: number
  voltage?: number | null
  estimated_ppm?: number | null
  gas_type?: string
  status?: GasStatus
  temperature?: number | null
  humidity?: number | null
  calibration_status?: CalibrationStatus
  timestamp: string
  mode: 'demo' | 'live'
  message_id?: string
  rssi?: number | null
  uptime_seconds?: number | null
  firmware_version?: string
}

export interface FacilityWithStats extends Facility {
  deviceCount: number
  onlineCount: number
  activeAlerts: number
  condition: Condition
}

export interface DeviceWithFacility extends Device {
  facilityName: string | null
  latestReading: SensorReading | null
  activeAlerts: number
  condition: Condition
}

export interface DashboardStats {
  totalDevices: number
  onlineDevices: number
  offlineDevices: number
  activeWarnings: number
  criticalIncidents: number
  averageAdc: number | null
  averageVoltage: number | null
  condition: Condition
  conditionReason: string
  lastUpdate: string | null
  unreadNotifications: number
}

export interface CommandDefinition {
  name: CommandName
  label: string
  description: string
  values: string[]
  requiresConfirmation: boolean
  allowedRoles: Role[]
  safetyClass: 'non_safety' | 'diagnostic' | 'maintenance'
}
