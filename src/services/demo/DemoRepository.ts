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
import { adcToVoltage, estimatePpm } from '@/lib/safety'
import { uid } from '@/lib/utils'
import type { ReadingQuery, Repository } from '../repository'
import { demoStore, type RepoScope } from './store'

export class DemoRepository implements Repository {
  readonly mode = 'demo' as const

  private async s() {
    await demoStore.ready()
    return demoStore
  }

  async getOrganization(id: string): Promise<Organization> {
    const store = await this.s()
    const organization = store.get().organizations.find((o) => o.id === id)
    if (!organization) throw new Error('Organization not found')
    return organization
  }

  async updateOrganization(id: string, patch: Partial<Organization>): Promise<Organization> {
    const store = await this.s()
    let result!: Organization
    store.mutate('organization', (state) => {
      const organization = state.organizations.find((o) => o.id === id)
      if (!organization) throw new Error('Organization not found')
      Object.assign(organization, patch, { id: organization.id })
      result = organization
    })
    return result
  }

  async getProfile(userId: string): Promise<Profile | null> {
    const store = await this.s()
    return store.get().profiles.find((p) => p.id === userId) ?? null
  }

  async updateProfile(userId: string, patch: Partial<Profile>): Promise<Profile> {
    const store = await this.s()
    let result!: Profile
    store.mutate('members', (state) => {
      const profile = state.profiles.find((p) => p.id === userId)
      if (!profile) throw new Error('Profile not found')
      Object.assign(profile, patch, { id: profile.id })
      const member = state.members.find((m) => m.userId === userId)
      if (member) {
        member.fullName = profile.fullName
        member.jobTitle = profile.jobTitle
        member.email = profile.email
      }
      result = profile
    })
    return result
  }

  async listMembers(orgId: string): Promise<OrganizationMember[]> {
    const store = await this.s()
    return store
      .get()
      .members.filter((m) => m.organizationId === orgId)
      .sort((a, b) => a.fullName.localeCompare(b.fullName))
  }

  async addMember(
    orgId: string,
    input: { email: string; fullName: string; role: OrganizationMember['role']; jobTitle?: string },
  ): Promise<OrganizationMember> {
    const store = await this.s()
    const member: OrganizationMember = {
      id: uid('mem'),
      organizationId: orgId,
      userId: uid('invite'),
      fullName: input.fullName,
      email: input.email,
      jobTitle: input.jobTitle ?? null,
      role: input.role,
      status: 'invited',
      joinedAt: new Date().toISOString(),
      lastActiveAt: new Date().toISOString(),
    }
    store.mutate('members', (state) => {
      if (state.members.some((m) => m.email.toLowerCase() === input.email.toLowerCase())) {
        throw new Error('A member with this email already exists.')
      }
      state.members.push(member)
    })
    return member
  }

  async updateMember(id: string, patch: Partial<OrganizationMember>): Promise<OrganizationMember> {
    const store = await this.s()
    let result!: OrganizationMember
    store.mutate('members', (state) => {
      const member = state.members.find((m) => m.id === id)
      if (!member) throw new Error('Member not found')
      Object.assign(member, patch, { id: member.id, organizationId: member.organizationId })
      const profile = state.profiles.find((p) => p.id === member.userId)
      if (profile && patch.role) profile.role = patch.role
      result = member
    })
    return result
  }

  async removeMember(id: string): Promise<void> {
    const store = await this.s()
    store.mutate('members', (state) => {
      state.members = state.members.filter((m) => m.id !== id)
    })
  }

  async listFacilities(orgId: string): Promise<Facility[]> {
    const store = await this.s()
    return store
      .get()
      .facilities.filter((f) => f.organizationId === orgId)
      .sort((a, b) => a.name.localeCompare(b.name))
  }

  async createFacility(
    orgId: string,
    input: Omit<Facility, 'id' | 'organizationId' | 'createdAt' | 'updatedAt'>,
  ): Promise<Facility> {
    const store = await this.s()
    const now = new Date().toISOString()
    const facility: Facility = {
      ...input,
      id: uid('fac'),
      organizationId: orgId,
      createdAt: now,
      updatedAt: now,
    }
    store.mutate('facilities', (state) => {
      state.facilities.push(facility)
    })
    return facility
  }

  async updateFacility(id: string, patch: Partial<Facility>): Promise<Facility> {
    const store = await this.s()
    let result!: Facility
    store.mutate('facilities', (state) => {
      const facility = state.facilities.find((f) => f.id === id)
      if (!facility) throw new Error('Facility not found')
      Object.assign(facility, patch, { id: facility.id, updatedAt: new Date().toISOString() })
      result = facility
    })
    return result
  }

  async deleteFacility(id: string): Promise<void> {
    const store = await this.s()
    store.mutate('facilities', (state) => {
      state.facilities = state.facilities.filter((f) => f.id !== id)
      state.devices.forEach((d) => {
        if (d.facilityId === id) d.facilityId = null
      })
    })
  }

  async listDevices(orgId: string): Promise<Device[]> {
    const store = await this.s()
    return store
      .get()
      .devices.filter((d) => d.organizationId === orgId)
      .sort((a, b) => a.name.localeCompare(b.name))
  }

  async getDevice(id: string): Promise<Device | null> {
    const store = await this.s()
    return store.get().devices.find((d) => d.id === id || d.deviceId === id) ?? null
  }

  async createDevice(orgId: string, input: CreateDeviceInput): Promise<Device> {
    const store = await this.s()
    const now = new Date().toISOString()
    const device: Device = {
      id: uid('dev'),
      organizationId: orgId,
      facilityId: input.facilityId || null,
      deviceId: input.deviceId,
      name: input.name,
      hardwareType: input.hardwareType,
      sensorType: input.sensorType,
      location: input.location,
      description: input.description,
      firmwareVersion: input.firmwareVersion,
      installationDate: input.installationDate,
      status: 'offline',
      lastHeartbeat: null,
      lastReadingAt: null,
      calibration: {
        status: 'uncalibrated',
        cleanAirAdc: null,
        referencePpm: null,
        referenceAdc: null,
        slope: null,
        calibratedAt: null,
        calibratedBy: null,
        notes: null,
      },
      thresholds: {
        warningAdc: input.warningAdc,
        dangerAdc: input.dangerAdc,
        warningPpm: null,
        dangerPpm: null,
      },
      source: 'demo',
      active: true,
      actuatorState: { auxiliaryFan: 'OFF', statusLed: 'OFF' },
      sampleIntervalSeconds: 10,
      createdAt: now,
      updatedAt: now,
    }
    store.mutate('devices', (state) => {
      if (state.devices.some((d) => d.deviceId.toLowerCase() === input.deviceId.toLowerCase())) {
        throw new Error('A device with this hardware ID is already registered.')
      }
      state.devices.push(device)
    })
    return device
  }

  async updateDevice(id: string, patch: Partial<Device>): Promise<Device> {
    const store = await this.s()
    let result!: Device
    store.mutate('devices', (state) => {
      const device = state.devices.find((d) => d.id === id)
      if (!device) throw new Error('Device not found')
      Object.assign(device, patch, { id: device.id, updatedAt: new Date().toISOString() })
      result = device
    })
    return result
  }

  async deleteDevice(id: string): Promise<void> {
    const store = await this.s()
    store.mutate('devices', (state) => {
      state.devices = state.devices.filter((d) => d.id !== id)
      state.readings = state.readings.filter((r) => r.deviceId !== id)
      state.alerts = state.alerts.filter((a) => a.deviceId !== id)
      state.commands = state.commands.filter((c) => c.deviceId !== id)
      state.heartbeats = state.heartbeats.filter((h) => h.deviceId !== id)
      state.incidents = state.incidents.map((i) =>
        i.deviceId === id ? { ...i, deviceId: null } : i,
      )
    })
  }

  async listReadings(query: ReadingQuery): Promise<SensorReading[]> {
    const store = await this.s()
    let readings = store.get().readings.filter((r) => r.organizationId === query.organizationId)
    if (query.deviceId) readings = readings.filter((r) => r.deviceId === query.deviceId)
    if (query.facilityId) readings = readings.filter((r) => r.facilityId === query.facilityId)
    if (query.from) readings = readings.filter((r) => r.timestamp >= query.from!)
    if (query.to) readings = readings.filter((r) => r.timestamp <= query.to!)
    readings = [...readings].sort((a, b) =>
      query.order === 'desc' ? b.timestamp.localeCompare(a.timestamp) : a.timestamp.localeCompare(b.timestamp),
    )
    if (query.limit) readings = readings.slice(0, query.limit)
    return readings
  }

  async latestReadings(orgId: string): Promise<SensorReading[]> {
    const store = await this.s()
    const latest = new Map<string, SensorReading>()
    for (const reading of store.get().readings) {
      if (reading.organizationId !== orgId) continue
      const current = latest.get(reading.deviceId)
      if (!current || reading.timestamp > current.timestamp) latest.set(reading.deviceId, reading)
    }
    return [...latest.values()]
  }

  async insertReading(reading: SensorReading): Promise<SensorReading> {
    const store = await this.s()
    const existing = store.get().readings.find((r) => r.dedupeKey === reading.dedupeKey)
    if (existing) return existing
    store.mutate('readings', (state) => {
      state.readings.push(reading)
      const device = state.devices.find((d) => d.id === reading.deviceId)
      if (device) {
        device.lastReadingAt = reading.timestamp
        device.lastHeartbeat = reading.timestamp
        device.status = 'online'
        if (device.facilityId === null) device.facilityId = reading.facilityId
      }
      const retentionMs =
        (state.organizations.find((o) => o.id === reading.organizationId)?.settings.dataRetentionDays ??
          90) * 86_400_000
      const cutoff = new Date(Date.now() - retentionMs).toISOString()
      if (state.readings.length > 20_000) {
        state.readings = state.readings.filter((r) => r.timestamp >= cutoff).slice(-18_000)
      }
    })
    return reading
  }

  async listHeartbeats(orgId: string, deviceId?: string, limit = 100): Promise<DeviceHeartbeat[]> {
    const store = await this.s()
    return store
      .get()
      .heartbeats.filter((h) => h.organizationId === orgId && (!deviceId || h.deviceId === deviceId))
      .sort((a, b) => b.at.localeCompare(a.at))
      .slice(0, limit)
  }

  async insertHeartbeat(heartbeat: DeviceHeartbeat): Promise<void> {
    const store = await this.s()
    store.mutate('devices', (state) => {
      state.heartbeats.push(heartbeat)
      const device = state.devices.find((d) => d.id === heartbeat.deviceId)
      if (device) {
        device.lastHeartbeat = heartbeat.at
        device.status = 'online'
      }
      if (state.heartbeats.length > 2000) state.heartbeats = state.heartbeats.slice(-1500)
    })
  }

  async listAlerts(orgId: string): Promise<Alert[]> {
    const store = await this.s()
    return store
      .get()
      .alerts.filter((a) => a.organizationId === orgId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  }

  async getAlert(id: string): Promise<Alert | null> {
    const store = await this.s()
    return store.get().alerts.find((a) => a.id === id) ?? null
  }

  async createAlert(alert: Alert): Promise<Alert> {
    const store = await this.s()
    store.mutate('alerts', (state) => {
      state.alerts.unshift(alert)
    })
    return alert
  }

  async updateAlert(id: string, patch: Partial<Alert>): Promise<Alert> {
    const store = await this.s()
    let result!: Alert
    store.mutate('alerts', (state) => {
      const alert = state.alerts.find((a) => a.id === id)
      if (!alert) throw new Error('Alert not found')
      Object.assign(alert, patch, { id: alert.id })
      result = alert
    })
    return result
  }

  async addAlertNote(id: string, note: AlertNote): Promise<Alert> {
    const store = await this.s()
    let result!: Alert
    store.mutate('alerts', (state) => {
      const alert = state.alerts.find((a) => a.id === id)
      if (!alert) throw new Error('Alert not found')
      alert.notes.push(note)
      result = alert
    })
    return result
  }

  async listIncidents(orgId: string): Promise<Incident[]> {
    const store = await this.s()
    return store
      .get()
      .incidents.filter((i) => i.organizationId === orgId)
      .sort((a, b) => b.openedAt.localeCompare(a.openedAt))
  }

  async getIncident(id: string): Promise<Incident | null> {
    const store = await this.s()
    return store.get().incidents.find((i) => i.id === id || i.reference === id) ?? null
  }

  async createIncident(incident: Incident): Promise<Incident> {
    const store = await this.s()
    store.mutate('incidents', (state) => {
      state.incidents.unshift(incident)
    })
    return incident
  }

  async updateIncident(id: string, patch: Partial<Incident>): Promise<Incident> {
    const store = await this.s()
    let result!: Incident
    store.mutate('incidents', (state) => {
      const incident = state.incidents.find((i) => i.id === id)
      if (!incident) throw new Error('Incident not found')
      Object.assign(incident, patch, { id: incident.id })
      result = incident
    })
    return result
  }

  async listCommands(orgId: string, deviceId?: string): Promise<DeviceCommand[]> {
    const store = await this.s()
    return store
      .get()
      .commands.filter((c) => c.organizationId === orgId && (!deviceId || c.deviceId === deviceId))
      .sort((a, b) => b.timestamp.localeCompare(a.timestamp))
  }

  async createCommand(command: DeviceCommand): Promise<DeviceCommand> {
    const store = await this.s()
    store.mutate('commands', (state) => {
      state.commands.unshift(command)
    })
    return command
  }

  async updateCommand(id: string, patch: Partial<DeviceCommand>): Promise<DeviceCommand> {
    const store = await this.s()
    let result!: DeviceCommand
    store.mutate('commands', (state) => {
      const command = state.commands.find((c) => c.id === id)
      if (!command) throw new Error('Command not found')
      Object.assign(command, patch, { id: command.id })
      result = command
    })
    return result
  }

  async listCommandLogs(orgId: string, commandId?: string): Promise<CommandLog[]> {
    const store = await this.s()
    return store
      .get()
      .commandLogs.filter((l) => l.organizationId === orgId && (!commandId || l.commandId === commandId))
      .sort((a, b) => a.at.localeCompare(b.at))
  }

  async appendCommandLog(log: CommandLog): Promise<CommandLog> {
    const store = await this.s()
    store.mutate('commands', (state) => {
      state.commandLogs.push(log)
    })
    return log
  }

  async listActivity(orgId: string, limit = 100): Promise<ActivityLog[]> {
    const store = await this.s()
    return store
      .get()
      .activity.filter((a) => a.organizationId === orgId)
      .sort((a, b) => b.at.localeCompare(a.at))
      .slice(0, limit)
  }

  async logActivity(entry: ActivityLog): Promise<ActivityLog> {
    const store = await this.s()
    store.mutate('activity', (state) => {
      state.activity.unshift(entry)
      if (state.activity.length > 500) state.activity = state.activity.slice(0, 400)
    })
    return entry
  }

  async listNotifications(orgId: string, userId: string, limit = 50): Promise<AppNotification[]> {
    const store = await this.s()
    return store
      .get()
      .notifications.filter(
        (n) =>
          n.organizationId === orgId && (n.userId === null || n.userId === userId),
      )
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, limit)
  }

  async createNotification(notification: AppNotification): Promise<AppNotification> {
    const store = await this.s()
    store.mutate('notifications', (state) => {
      state.notifications.unshift(notification)
      if (state.notifications.length > 300) state.notifications = state.notifications.slice(0, 250)
    })
    return notification
  }

  async markNotificationRead(id: string): Promise<void> {
    const store = await this.s()
    store.mutate('notifications', (state) => {
      const n = state.notifications.find((x) => x.id === id)
      if (n) n.read = true
    })
  }

  async markAllNotificationsRead(orgId: string, userId: string): Promise<void> {
    const store = await this.s()
    store.mutate('notifications', (state) => {
      state.notifications.forEach((n) => {
        if (n.organizationId === orgId && (n.userId === null || n.userId === userId)) n.read = true
      })
    })
  }

  async getNotificationPreferences(orgId: string, userId: string): Promise<NotificationPreferences> {
    const store = await this.s()
    return (
      store.get().notificationPrefs[userId] ?? {
        organizationId: orgId,
        userId,
        inApp: true,
        email: false,
        categories: {
          gas_warning: true,
          gas_danger: true,
          device_offline: true,
          device_recovered: true,
          command: true,
          system: false,
        },
        quietHoursEnabled: false,
        quietHoursStart: '22:00',
        quietHoursEnd: '06:00',
        digest: 'instant',
      }
    )
  }

  async updateNotificationPreferences(prefs: NotificationPreferences): Promise<NotificationPreferences> {
    const store = await this.s()
    store.mutate('notifications', (state) => {
      state.notificationPrefs[prefs.userId] = prefs
    })
    return prefs
  }

  subscribe(listener: (scope: RepoScope) => void): () => void {
    return demoStore.subscribe(listener)
  }

  async resetDemo(): Promise<void> {
    await demoStore.ready()
    await demoStore.reset()
  }
}

/** Recompute calibrated estimate for a device when calibration changes. */
export function reestimate(rawAdc: number, device: Device) {
  return {
    voltage: adcToVoltage(rawAdc),
    estimatedPpm: estimatePpm(rawAdc, device.calibration),
  }
}
