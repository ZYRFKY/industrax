/* eslint-disable @typescript-eslint/no-explicit-any */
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
import { requireSupabase } from '@/lib/supabase'
import { uid } from '@/lib/utils'
import type { ReadingQuery, Repository } from '../repository'
import type { RepoScope } from '../demo/store'

const nowIso = () => new Date().toISOString()

function mapOrg(row: any): Organization {
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    plan: row.plan,
    mode: row.mode ?? 'live',
    createdAt: row.created_at,
    settings: {
      defaultWarningAdc: 1800,
      defaultDangerAdc: 2600,
      staleAfterSeconds: 180,
      offlineAfterSeconds: 300,
      commandTimeoutSeconds: 30,
      dataRetentionDays: 90,
      timezone: 'UTC',
      safetyContactEmail: '',
      ...(row.settings ?? {}),
    },
  }
}

function mapProfile(row: any): Profile {
  return {
    id: row.id,
    fullName: row.full_name,
    email: row.email,
    avatarUrl: row.avatar_url ?? null,
    organizationId: row.organization_id ?? null,
    jobTitle: row.job_title ?? null,
    role: row.role,
    emailVerified: Boolean(row.email_verified),
    createdAt: row.created_at,
    lastActiveAt: row.last_active_at ?? row.created_at,
  }
}

function mapFacility(row: any): Facility {
  return {
    id: row.id,
    organizationId: row.organization_id,
    name: row.name,
    code: row.code,
    type: row.type,
    location: row.location ?? '',
    description: row.description ?? '',
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

function mapDevice(row: any): Device {
  return {
    id: row.id,
    organizationId: row.organization_id,
    facilityId: row.facility_id ?? null,
    deviceId: row.device_id,
    name: row.name,
    hardwareType: row.hardware_type,
    sensorType: row.sensor_type,
    location: row.location ?? '',
    description: row.description ?? '',
    firmwareVersion: row.firmware_version ?? 'unknown',
    installationDate: row.installation_date,
    status: row.status,
    lastHeartbeat: row.last_heartbeat,
    lastReadingAt: row.last_reading_at,
    calibration: row.calibration ?? {
      status: 'uncalibrated',
      cleanAirAdc: null,
      referencePpm: null,
      referenceAdc: null,
      slope: null,
      calibratedAt: null,
      calibratedBy: null,
      notes: null,
    },
    thresholds: row.thresholds ?? { warningAdc: 1800, dangerAdc: 2600, warningPpm: null, dangerPpm: null },
    source: row.source ?? 'hardware',
    active: row.active ?? true,
    actuatorState: row.actuator_state ?? { auxiliaryFan: 'OFF', statusLed: 'OFF' },
    sampleIntervalSeconds: row.sample_interval_seconds ?? 10,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

function mapReading(row: any): SensorReading {
  return {
    id: row.id,
    organizationId: row.organization_id,
    deviceId: row.device_id,
    facilityId: row.facility_id ?? null,
    sensorType: row.sensor_type,
    rawAdc: row.raw_adc,
    voltage: Number(row.voltage),
    estimatedPpm: row.estimated_ppm,
    gasType: row.gas_type,
    status: row.status,
    temperature: row.temperature,
    humidity: row.humidity,
    calibrationStatus: row.calibration_status,
    source: row.source,
    timestamp: row.timestamp,
    receivedAt: row.received_at,
    dedupeKey: row.dedupe_key,
  }
}

function mapAlert(row: any): Alert {
  return {
    id: row.id,
    organizationId: row.organization_id,
    deviceId: row.device_id,
    facilityId: row.facility_id,
    type: row.type,
    severity: row.severity,
    status: row.status,
    title: row.title,
    message: row.message,
    readingId: row.reading_id,
    readingValue: row.reading_value,
    thresholdValue: row.threshold_value,
    source: row.source,
    createdAt: row.created_at,
    acknowledgedAt: row.acknowledged_at,
    acknowledgedBy: row.acknowledged_by,
    resolvedAt: row.resolved_at,
    resolvedBy: row.resolved_by,
    notes: row.notes ?? [],
  }
}

function mapIncident(row: any): Incident {
  return {
    id: row.id,
    organizationId: row.organization_id,
    alertId: row.alert_id,
    deviceId: row.device_id,
    facilityId: row.facility_id,
    reference: row.reference,
    title: row.title,
    summary: row.summary ?? '',
    severity: row.severity,
    status: row.status,
    openedAt: row.opened_at,
    closedAt: row.closed_at,
    ownerId: row.owner_id,
    ownerName: row.owner_name,
    operatorNotes: row.operator_notes ?? '',
    rootCause: row.root_cause ?? '',
    correctiveAction: row.corrective_action ?? '',
    timeline: row.timeline ?? [],
  }
}

function mapCommand(row: any): DeviceCommand {
  return {
    id: row.id,
    organizationId: row.organization_id,
    deviceId: row.device_id,
    command: row.command,
    value: row.value,
    requestedBy: row.requested_by,
    requestedByName: row.requested_by_name ?? 'Unknown',
    status: row.status,
    timestamp: row.created_at,
    sentAt: row.sent_at,
    acknowledgedAt: row.acknowledged_at,
    executedAt: row.executed_at,
    completedAt: row.completed_at,
    timeoutAt: row.timeout_at,
    failureReason: row.failure_reason,
    requiresConfirmation: row.requires_confirmation ?? true,
    source: row.source ?? 'hardware',
    mqttTopic: row.mqtt_topic ?? '',
  }
}

function mapNotification(row: any): AppNotification {
  return {
    id: row.id,
    organizationId: row.organization_id,
    userId: row.user_id,
    category: row.category,
    title: row.title,
    body: row.body,
    link: row.link,
    read: row.read,
    createdAt: row.created_at,
    severity: row.severity,
  }
}

export class SupabaseRepository implements Repository {
  readonly mode = 'live' as const
  private sb = requireSupabase()

  private fail(context: string, error: { message: string } | null): never {
    throw new Error(`${context}: ${error?.message ?? 'Unknown database error'}`)
  }

  async getOrganization(id: string): Promise<Organization> {
    const { data, error } = await this.sb.from('organizations').select('*').eq('id', id).single()
    if (error || !data) this.fail('Load organization', error)
    return mapOrg(data)
  }

  async updateOrganization(id: string, patch: Partial<Organization>): Promise<Organization> {
    const row: any = {}
    if (patch.name !== undefined) row.name = patch.name
    if (patch.plan !== undefined) row.plan = patch.plan
    if (patch.settings !== undefined) row.settings = patch.settings
    const { data, error } = await this.sb.from('organizations').update(row).eq('id', id).select('*').single()
    if (error || !data) this.fail('Update organization', error)
    return mapOrg(data)
  }

  async getProfile(userId: string): Promise<Profile | null> {
    const { data, error } = await this.sb.from('profiles').select('*').eq('id', userId).maybeSingle()
    if (error) this.fail('Load profile', error)
    return data ? mapProfile(data) : null
  }

  async updateProfile(userId: string, patch: Partial<Profile>): Promise<Profile> {
    const row: any = {}
    if (patch.fullName !== undefined) row.full_name = patch.fullName
    if (patch.avatarUrl !== undefined) row.avatar_url = patch.avatarUrl
    if (patch.jobTitle !== undefined) row.job_title = patch.jobTitle
    if (patch.lastActiveAt !== undefined) row.last_active_at = patch.lastActiveAt
    const { data, error } = await this.sb.from('profiles').update(row).eq('id', userId).select('*').single()
    if (error || !data) this.fail('Update profile', error)
    return mapProfile(data)
  }

  async listMembers(orgId: string): Promise<OrganizationMember[]> {
    const { data, error } = await this.sb
      .from('organization_members')
      .select('*')
      .eq('organization_id', orgId)
      .order('joined_at', { ascending: true })
    if (error) this.fail('Load team', error)
    const rows = (data ?? []) as any[]
    if (rows.length === 0) return []
    const ids = rows.map((r) => r.user_id).filter((id: string | null): id is string => Boolean(id))
    const { data: profiles } =
      ids.length > 0 ? await this.sb.from('profiles').select('*').in('id', ids) : { data: [] as any[] }
    const byId = new Map<string, any>((profiles ?? []).map((p: any) => [p.id, p]))
    return rows.map((r) => {
      const p = byId.get(r.user_id)
      return {
        id: r.id,
        organizationId: r.organization_id,
        userId: r.user_id,
        fullName: p?.full_name ?? r.invited_email ?? 'Pending invite',
        email: p?.email ?? r.invited_email ?? '',
        jobTitle: p?.job_title ?? null,
        role: r.role,
        status: r.status,
        joinedAt: r.joined_at,
        lastActiveAt: p?.last_active_at ?? r.joined_at,
      }
    })
  }

  async addMember(
    orgId: string,
    input: { email: string; fullName: string; role: OrganizationMember['role']; jobTitle?: string },
  ): Promise<OrganizationMember> {
    // Production invites are sent by the `invite-member` Edge Function which
    // uses the service role after verifying the caller is an org admin.
    const { data, error } = await this.sb.functions.invoke('invite-member', {
      body: { organizationId: orgId, ...input },
    })
    if (error) this.fail('Invite member', error)
    const member = (data as any)?.member
    return {
      id: member?.id ?? uid('mem'),
      organizationId: orgId,
      userId: member?.user_id ?? uid('invite'),
      fullName: input.fullName,
      email: input.email,
      jobTitle: input.jobTitle ?? null,
      role: input.role,
      status: 'invited',
      joinedAt: nowIso(),
      lastActiveAt: nowIso(),
    }
  }

  async updateMember(id: string, patch: Partial<OrganizationMember>): Promise<OrganizationMember> {
    const row: any = {}
    if (patch.role) row.role = patch.role
    if (patch.status) row.status = patch.status
    const { data, error } = await this.sb.from('organization_members').update(row).eq('id', id).select('*').single()
    if (error || !data) this.fail('Update member', error)
    return {
      id: data.id,
      organizationId: data.organization_id,
      userId: data.user_id,
      fullName: patch.fullName ?? '',
      email: patch.email ?? '',
      jobTitle: patch.jobTitle ?? null,
      role: data.role,
      status: data.status,
      joinedAt: data.joined_at,
      lastActiveAt: data.last_active_at ?? data.joined_at,
    }
  }

  async removeMember(id: string): Promise<void> {
    const { error } = await this.sb.from('organization_members').delete().eq('id', id)
    if (error) this.fail('Remove member', error)
  }

  async listFacilities(orgId: string): Promise<Facility[]> {
    const { data, error } = await this.sb.from('facilities').select('*').eq('organization_id', orgId).order('name')
    if (error) this.fail('Load facilities', error)
    return (data ?? []).map(mapFacility)
  }

  async createFacility(
    orgId: string,
    input: Omit<Facility, 'id' | 'organizationId' | 'createdAt' | 'updatedAt'>,
  ): Promise<Facility> {
    const { data, error } = await this.sb
      .from('facilities')
      .insert({ organization_id: orgId, ...input })
      .select('*')
      .single()
    if (error || !data) this.fail('Create facility', error)
    return mapFacility(data)
  }

  async updateFacility(id: string, patch: Partial<Facility>): Promise<Facility> {
    const row: any = {}
    if (patch.name !== undefined) row.name = patch.name
    if (patch.code !== undefined) row.code = patch.code
    if (patch.type !== undefined) row.type = patch.type
    if (patch.location !== undefined) row.location = patch.location
    if (patch.description !== undefined) row.description = patch.description
    const { data, error } = await this.sb.from('facilities').update(row).eq('id', id).select('*').single()
    if (error || !data) this.fail('Update facility', error)
    return mapFacility(data)
  }

  async deleteFacility(id: string): Promise<void> {
    const { error } = await this.sb.from('facilities').delete().eq('id', id)
    if (error) this.fail('Delete facility', error)
  }

  async listDevices(orgId: string): Promise<Device[]> {
    const { data, error } = await this.sb.from('devices').select('*').eq('organization_id', orgId).order('name')
    if (error) this.fail('Load devices', error)
    return (data ?? []).map(mapDevice)
  }

  async getDevice(id: string): Promise<Device | null> {
    const { data, error } = await this.sb
      .from('devices')
      .select('*')
      .or(`id.eq.${id},device_id.eq.${id}`)
      .maybeSingle()
    if (error) this.fail('Load device', error)
    return data ? mapDevice(data) : null
  }

  async createDevice(orgId: string, input: CreateDeviceInput): Promise<Device> {
    const { data, error } = await this.sb.functions.invoke('register-device', {
      body: { organizationId: orgId, ...input },
    })
    if (error) this.fail('Register device', error)
    return mapDevice((data as any).device)
  }

  async updateDevice(id: string, patch: Partial<Device>): Promise<Device> {
    const row: any = {}
    if (patch.name !== undefined) row.name = patch.name
    if (patch.facilityId !== undefined) row.facility_id = patch.facilityId
    if (patch.location !== undefined) row.location = patch.location
    if (patch.description !== undefined) row.description = patch.description
    if (patch.firmwareVersion !== undefined) row.firmware_version = patch.firmwareVersion
    if (patch.status !== undefined) row.status = patch.status
    if (patch.calibration !== undefined) row.calibration = patch.calibration
    if (patch.thresholds !== undefined) row.thresholds = patch.thresholds
    if (patch.active !== undefined) row.active = patch.active
    if (patch.actuatorState !== undefined) row.actuator_state = patch.actuatorState
    if (patch.sampleIntervalSeconds !== undefined) row.sample_interval_seconds = patch.sampleIntervalSeconds
    const { data, error } = await this.sb.from('devices').update(row).eq('id', id).select('*').single()
    if (error || !data) this.fail('Update device', error)
    return mapDevice(data)
  }

  async deleteDevice(id: string): Promise<void> {
    const { error } = await this.sb.from('devices').delete().eq('id', id)
    if (error) this.fail('Delete device', error)
  }

  async listReadings(query: ReadingQuery): Promise<SensorReading[]> {
    let request = this.sb
      .from('sensor_readings')
      .select('*')
      .eq('organization_id', query.organizationId)
      .order('timestamp', { ascending: query.order !== 'desc' })
    if (query.deviceId) request = request.eq('device_id', query.deviceId)
    if (query.facilityId) request = request.eq('facility_id', query.facilityId)
    if (query.from) request = request.gte('timestamp', query.from)
    if (query.to) request = request.lte('timestamp', query.to)
    if (query.limit) request = request.limit(query.limit)
    const { data, error } = await request
    if (error) this.fail('Load readings', error)
    return (data ?? []).map(mapReading)
  }

  async latestReadings(orgId: string): Promise<SensorReading[]> {
    const { data, error } = await this.sb
      .from('sensor_readings')
      .select('*')
      .eq('organization_id', orgId)
      .order('timestamp', { ascending: false })
      .limit(1000)
    if (error) this.fail('Load latest readings', error)
    const latest = new Map<string, SensorReading>()
    for (const row of (data ?? []).map(mapReading)) {
      if (!latest.has(row.deviceId)) latest.set(row.deviceId, row)
    }
    return [...latest.values()]
  }

  async insertReading(reading: SensorReading): Promise<SensorReading> {
    const { data, error } = await this.sb
      .from('sensor_readings')
      .upsert(
        {
          organization_id: reading.organizationId,
          device_id: reading.deviceId,
          facility_id: reading.facilityId,
          sensor_type: reading.sensorType,
          raw_adc: reading.rawAdc,
          voltage: reading.voltage,
          estimated_ppm: reading.estimatedPpm,
          gas_type: reading.gasType,
          status: reading.status,
          temperature: reading.temperature,
          humidity: reading.humidity,
          calibration_status: reading.calibrationStatus,
          source: reading.source,
          timestamp: reading.timestamp,
          received_at: reading.receivedAt,
          dedupe_key: reading.dedupeKey,
        },
        { onConflict: 'dedupe_key', ignoreDuplicates: true },
      )
      .select('*')
      .maybeSingle()
    if (error) this.fail('Insert reading', error)
    return data ? mapReading(data) : reading
  }

  async listHeartbeats(orgId: string, deviceId?: string, limit = 100): Promise<DeviceHeartbeat[]> {
    let request = this.sb
      .from('device_heartbeats')
      .select('*')
      .eq('organization_id', orgId)
      .order('at', { ascending: false })
      .limit(limit)
    if (deviceId) request = request.eq('device_id', deviceId)
    const { data, error } = await request
    if (error) this.fail('Load heartbeats', error)
    return (data ?? []).map((r: any) => ({
      id: r.id,
      deviceId: r.device_id,
      organizationId: r.organization_id,
      at: r.at,
      rssi: r.rssi,
      uptimeSeconds: r.uptime_seconds,
      firmwareVersion: r.firmware_version,
      source: r.source,
    }))
  }

  async insertHeartbeat(heartbeat: DeviceHeartbeat): Promise<void> {
    const { error } = await this.sb.from('device_heartbeats').insert({
      organization_id: heartbeat.organizationId,
      device_id: heartbeat.deviceId,
      at: heartbeat.at,
      rssi: heartbeat.rssi,
      uptime_seconds: heartbeat.uptimeSeconds,
      firmware_version: heartbeat.firmwareVersion,
      source: heartbeat.source,
    })
    if (error) this.fail('Insert heartbeat', error)
  }

  async listAlerts(orgId: string): Promise<Alert[]> {
    const { data, error } = await this.sb
      .from('alerts')
      .select('*')
      .eq('organization_id', orgId)
      .order('created_at', { ascending: false })
    if (error) this.fail('Load alerts', error)
    return (data ?? []).map(mapAlert)
  }

  async getAlert(id: string): Promise<Alert | null> {
    const { data, error } = await this.sb.from('alerts').select('*').eq('id', id).maybeSingle()
    if (error) this.fail('Load alert', error)
    return data ? mapAlert(data) : null
  }

  async createAlert(alert: Alert): Promise<Alert> {
    const { data, error } = await this.sb
      .from('alerts')
      .insert({
        organization_id: alert.organizationId,
        device_id: alert.deviceId,
        facility_id: alert.facilityId,
        type: alert.type,
        severity: alert.severity,
        status: alert.status,
        title: alert.title,
        message: alert.message,
        reading_id: alert.readingId,
        reading_value: alert.readingValue,
        threshold_value: alert.thresholdValue,
        source: alert.source,
        created_at: alert.createdAt,
        notes: alert.notes,
      })
      .select('*')
      .single()
    if (error || !data) this.fail('Create alert', error)
    return mapAlert(data)
  }

  async updateAlert(id: string, patch: Partial<Alert>): Promise<Alert> {
    const row: any = {}
    if (patch.status !== undefined) row.status = patch.status
    if (patch.acknowledgedAt !== undefined) row.acknowledged_at = patch.acknowledgedAt
    if (patch.acknowledgedBy !== undefined) row.acknowledged_by = patch.acknowledgedBy
    if (patch.resolvedAt !== undefined) row.resolved_at = patch.resolvedAt
    if (patch.resolvedBy !== undefined) row.resolved_by = patch.resolvedBy
    if (patch.notes !== undefined) row.notes = patch.notes
    const { data, error } = await this.sb.from('alerts').update(row).eq('id', id).select('*').single()
    if (error || !data) this.fail('Update alert', error)
    return mapAlert(data)
  }

  async addAlertNote(id: string, note: AlertNote): Promise<Alert> {
    const alert = await this.getAlert(id)
    if (!alert) throw new Error('Alert not found')
    return this.updateAlert(id, { notes: [...alert.notes, note] })
  }

  async listIncidents(orgId: string): Promise<Incident[]> {
    const { data, error } = await this.sb
      .from('incidents')
      .select('*')
      .eq('organization_id', orgId)
      .order('opened_at', { ascending: false })
    if (error) this.fail('Load incidents', error)
    return (data ?? []).map(mapIncident)
  }

  async getIncident(id: string): Promise<Incident | null> {
    const { data, error } = await this.sb
      .from('incidents')
      .select('*')
      .or(`id.eq.${id},reference.eq.${id}`)
      .maybeSingle()
    if (error) this.fail('Load incident', error)
    return data ? mapIncident(data) : null
  }

  async createIncident(incident: Incident): Promise<Incident> {
    const { data, error } = await this.sb
      .from('incidents')
      .insert({
        organization_id: incident.organizationId,
        alert_id: incident.alertId,
        device_id: incident.deviceId,
        facility_id: incident.facilityId,
        reference: incident.reference,
        title: incident.title,
        summary: incident.summary,
        severity: incident.severity,
        status: incident.status,
        opened_at: incident.openedAt,
        owner_id: incident.ownerId,
        owner_name: incident.ownerName,
        operator_notes: incident.operatorNotes,
        timeline: incident.timeline,
      })
      .select('*')
      .single()
    if (error || !data) this.fail('Create incident', error)
    return mapIncident(data)
  }

  async updateIncident(id: string, patch: Partial<Incident>): Promise<Incident> {
    const row: any = {}
    if (patch.status !== undefined) row.status = patch.status
    if (patch.closedAt !== undefined) row.closed_at = patch.closedAt
    if (patch.ownerId !== undefined) row.owner_id = patch.ownerId
    if (patch.ownerName !== undefined) row.owner_name = patch.ownerName
    if (patch.operatorNotes !== undefined) row.operator_notes = patch.operatorNotes
    if (patch.rootCause !== undefined) row.root_cause = patch.rootCause
    if (patch.correctiveAction !== undefined) row.corrective_action = patch.correctiveAction
    if (patch.timeline !== undefined) row.timeline = patch.timeline
    const { data, error } = await this.sb.from('incidents').update(row).eq('id', id).select('*').single()
    if (error || !data) this.fail('Update incident', error)
    return mapIncident(data)
  }

  async listCommands(orgId: string, deviceId?: string): Promise<DeviceCommand[]> {
    let request = this.sb
      .from('device_commands')
      .select('*')
      .eq('organization_id', orgId)
      .order('created_at', { ascending: false })
    if (deviceId) request = request.eq('device_id', deviceId)
    const { data, error } = await request
    if (error) this.fail('Load commands', error)
    return (data ?? []).map(mapCommand)
  }

  async createCommand(command: DeviceCommand): Promise<DeviceCommand> {
    const { data, error } = await this.sb.functions.invoke('send-command', {
      body: {
        organizationId: command.organizationId,
        deviceId: command.deviceId,
        command: command.command,
        value: command.value,
      },
    })
    if (error) this.fail('Send command', error)
    return mapCommand((data as any).command)
  }

  async updateCommand(id: string, patch: Partial<DeviceCommand>): Promise<DeviceCommand> {
    const row: any = {}
    if (patch.status !== undefined) row.status = patch.status
    if (patch.failureReason !== undefined) row.failure_reason = patch.failureReason
    if (patch.executedAt !== undefined) row.executed_at = patch.executedAt
    if (patch.completedAt !== undefined) row.completed_at = patch.completedAt
    const { data, error } = await this.sb.from('device_commands').update(row).eq('id', id).select('*').single()
    if (error || !data) this.fail('Update command', error)
    return mapCommand(data)
  }

  async listCommandLogs(orgId: string, commandId?: string): Promise<CommandLog[]> {
    let request = this.sb
      .from('device_command_logs')
      .select('*')
      .eq('organization_id', orgId)
      .order('at', { ascending: true })
    if (commandId) request = request.eq('command_id', commandId)
    const { data, error } = await request
    if (error) this.fail('Load command logs', error)
    return (data ?? []).map((r: any) => ({
      id: r.id,
      commandId: r.command_id,
      organizationId: r.organization_id,
      at: r.at,
      level: r.level,
      message: r.message,
      actor: r.actor,
    }))
  }

  async appendCommandLog(log: CommandLog): Promise<CommandLog> {
    const { error } = await this.sb.from('device_command_logs').insert({
      organization_id: log.organizationId,
      command_id: log.commandId,
      at: log.at,
      level: log.level,
      message: log.message,
      actor: log.actor,
    })
    if (error) this.fail('Append command log', error)
    return log
  }

  async listActivity(orgId: string, limit = 100): Promise<ActivityLog[]> {
    const { data, error } = await this.sb
      .from('activity_logs')
      .select('*')
      .eq('organization_id', orgId)
      .order('at', { ascending: false })
      .limit(limit)
    if (error) this.fail('Load activity', error)
    return (data ?? []).map((r: any) => ({
      id: r.id,
      organizationId: r.organization_id,
      category: r.category,
      actorId: r.actor_id,
      actorName: r.actor_name,
      message: r.message,
      detail: r.detail,
      at: r.at,
      severity: r.severity,
    }))
  }

  async logActivity(entry: ActivityLog): Promise<ActivityLog> {
    const { error } = await this.sb.from('activity_logs').insert({
      organization_id: entry.organizationId,
      category: entry.category,
      actor_id: entry.actorId,
      actor_name: entry.actorName,
      message: entry.message,
      detail: entry.detail,
      at: entry.at,
      severity: entry.severity,
    })
    if (error) this.fail('Log activity', error)
    return entry
  }

  async listNotifications(orgId: string, userId: string, limit = 50): Promise<AppNotification[]> {
    const { data, error } = await this.sb
      .from('notifications')
      .select('*')
      .eq('organization_id', orgId)
      .or(`user_id.is.null,user_id.eq.${userId}`)
      .order('created_at', { ascending: false })
      .limit(limit)
    if (error) this.fail('Load notifications', error)
    return (data ?? []).map(mapNotification)
  }

  async createNotification(notification: AppNotification): Promise<AppNotification> {
    const { data, error } = await this.sb
      .from('notifications')
      .insert({
        organization_id: notification.organizationId,
        user_id: notification.userId,
        category: notification.category,
        title: notification.title,
        body: notification.body,
        link: notification.link,
        read: notification.read,
        severity: notification.severity,
      })
      .select('*')
      .single()
    if (error || !data) this.fail('Create notification', error)
    return mapNotification(data)
  }

  async markNotificationRead(id: string): Promise<void> {
    const { error } = await this.sb.from('notifications').update({ read: true }).eq('id', id)
    if (error) this.fail('Mark notification read', error)
  }

  async markAllNotificationsRead(orgId: string, userId: string): Promise<void> {
    const { error } = await this.sb
      .from('notifications')
      .update({ read: true })
      .eq('organization_id', orgId)
      .or(`user_id.is.null,user_id.eq.${userId}`)
    if (error) this.fail('Mark notifications read', error)
  }

  async getNotificationPreferences(orgId: string, userId: string): Promise<NotificationPreferences> {
    const { data, error } = await this.sb
      .from('notification_preferences')
      .select('*')
      .eq('organization_id', orgId)
      .eq('user_id', userId)
      .maybeSingle()
    if (error) this.fail('Load notification preferences', error)
    if (!data) {
      return {
        organizationId: orgId,
        userId,
        inApp: true,
        email: true,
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
    }
    return {
      organizationId: data.organization_id,
      userId: data.user_id,
      inApp: data.in_app,
      email: data.email,
      categories: data.categories,
      quietHoursEnabled: data.quiet_hours_enabled,
      quietHoursStart: data.quiet_hours_start,
      quietHoursEnd: data.quiet_hours_end,
      digest: data.digest,
    }
  }

  async updateNotificationPreferences(prefs: NotificationPreferences): Promise<NotificationPreferences> {
    const { error } = await this.sb.from('notification_preferences').upsert(
      {
        organization_id: prefs.organizationId,
        user_id: prefs.userId,
        in_app: prefs.inApp,
        email: prefs.email,
        categories: prefs.categories,
        quiet_hours_enabled: prefs.quietHoursEnabled,
        quiet_hours_start: prefs.quietHoursStart,
        quiet_hours_end: prefs.quietHoursEnd,
        digest: prefs.digest,
      },
      { onConflict: 'organization_id,user_id' },
    )
    if (error) this.fail('Save notification preferences', error)
    return prefs
  }

  subscribe(listener: (scope: RepoScope) => void): () => void {
    const channel = this.sb.channel('industrax-repository')
    const mapping: Record<string, RepoScope> = {
      sensor_readings: 'readings',
      alerts: 'alerts',
      incidents: 'incidents',
      devices: 'devices',
      facilities: 'facilities',
      device_commands: 'commands',
      activity_logs: 'activity',
      notifications: 'notifications',
      organization_members: 'members',
      organizations: 'organization',
    }
    Object.entries(mapping).forEach(([table, scope]) => {
      channel.on('postgres_changes', { event: '*', schema: 'public', table }, () => listener(scope))
    })
    channel.subscribe()
    return () => {
      void this.sb.removeChannel(channel)
    }
  }
}
