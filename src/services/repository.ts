import type {
  ActivityLog,
  Alert,
  AlertNote,
  AppNotification,
  CommandLog,
  CreateDeviceInput,
  Device,
  DeviceCommand,
  DeviceHeartbeat,
  Facility,
  Incident,
  NotificationPreferences,
  Organization,
  OrganizationMember,
  Profile,
  SensorReading,
} from '@/lib/types'
import type { RepoScope } from './demo/store'

export interface ReadingQuery {
  organizationId: string
  deviceId?: string
  facilityId?: string
  from?: string
  to?: string
  limit?: number
  order?: 'asc' | 'desc'
}

export interface Repository {
  readonly mode: 'demo' | 'live'

  getOrganization(id: string): Promise<Organization>
  updateOrganization(id: string, patch: Partial<Organization>): Promise<Organization>
  getProfile(userId: string): Promise<Profile | null>
  updateProfile(userId: string, patch: Partial<Profile>): Promise<Profile>

  listMembers(orgId: string): Promise<OrganizationMember[]>
  addMember(
    orgId: string,
    input: { email: string; fullName: string; role: OrganizationMember['role']; jobTitle?: string },
  ): Promise<OrganizationMember>
  updateMember(id: string, patch: Partial<OrganizationMember>): Promise<OrganizationMember>
  removeMember(id: string): Promise<void>

  listFacilities(orgId: string): Promise<Facility[]>
  createFacility(orgId: string, input: Omit<Facility, 'id' | 'organizationId' | 'createdAt' | 'updatedAt'>): Promise<Facility>
  updateFacility(id: string, patch: Partial<Facility>): Promise<Facility>
  deleteFacility(id: string): Promise<void>

  listDevices(orgId: string): Promise<Device[]>
  getDevice(id: string): Promise<Device | null>
  createDevice(orgId: string, input: CreateDeviceInput): Promise<Device>
  updateDevice(id: string, patch: Partial<Device>): Promise<Device>
  deleteDevice(id: string): Promise<void>

  listReadings(query: ReadingQuery): Promise<SensorReading[]>
  latestReadings(orgId: string): Promise<SensorReading[]>
  insertReading(reading: SensorReading): Promise<SensorReading>
  listHeartbeats(orgId: string, deviceId?: string, limit?: number): Promise<DeviceHeartbeat[]>
  insertHeartbeat(heartbeat: DeviceHeartbeat): Promise<void>

  listAlerts(orgId: string): Promise<Alert[]>
  getAlert(id: string): Promise<Alert | null>
  createAlert(alert: Alert): Promise<Alert>
  updateAlert(id: string, patch: Partial<Alert>): Promise<Alert>
  addAlertNote(id: string, note: AlertNote): Promise<Alert>

  listIncidents(orgId: string): Promise<Incident[]>
  getIncident(id: string): Promise<Incident | null>
  createIncident(incident: Incident): Promise<Incident>
  updateIncident(id: string, patch: Partial<Incident>): Promise<Incident>

  listCommands(orgId: string, deviceId?: string): Promise<DeviceCommand[]>
  createCommand(command: DeviceCommand): Promise<DeviceCommand>
  updateCommand(id: string, patch: Partial<DeviceCommand>): Promise<DeviceCommand>
  listCommandLogs(orgId: string, commandId?: string): Promise<CommandLog[]>
  appendCommandLog(log: CommandLog): Promise<CommandLog>

  listActivity(orgId: string, limit?: number): Promise<ActivityLog[]>
  logActivity(entry: ActivityLog): Promise<ActivityLog>

  listNotifications(orgId: string, userId: string, limit?: number): Promise<AppNotification[]>
  createNotification(notification: AppNotification): Promise<AppNotification>
  markNotificationRead(id: string): Promise<void>
  markAllNotificationsRead(orgId: string, userId: string): Promise<void>

  getNotificationPreferences(orgId: string, userId: string): Promise<NotificationPreferences>
  updateNotificationPreferences(prefs: NotificationPreferences): Promise<NotificationPreferences>

  subscribe(listener: (scope: RepoScope) => void): () => void
  resetDemo?(): Promise<void>
}
