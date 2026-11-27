import { COMMAND_DEFINITIONS } from '@/lib/constants'
import { canIssueCommand, isSafetyCriticalCommand } from '@/lib/commands'
import { adcToVoltage, classifyReading, estimatePpm } from '@/lib/safety'
import type {
  Alert,
  AppNotification,
  CommandLog,
  Device,
  DeviceCommand,
  Incident,
  NotificationCategory,
  OrganizationSettings,
  Profile,
  Role,
  SensorReading,
} from '@/lib/types'
import { fmtAdc } from '@/lib/format'
import { uid } from '@/lib/utils'
import type { Repository } from '@/services/repository'
import type { MqttAdapter } from './MqttAdapter'
import { commandAckSchema, telemetrySchema, validateTimestamp, heartbeatSchema } from './validation'
import { allDevicesTopic, deviceTopic, parseDeviceTopic } from './topics'

export interface IngestResult {
  accepted: boolean
  reason?: string
  reading?: SensorReading
}

export class IoTService {
  private started = false
  private unsubscribers: Array<() => void> = []
  private lastHealthCheck = 0
  private lastHealthByOrg = new Map<string, number>()

  constructor(
    private readonly repo: Repository,
    private readonly adapter: MqttAdapter,
  ) {}

  async start(): Promise<void> {
    if (this.started) return
    this.started = true
    await this.adapter.connect()
    this.unsubscribers.push(
      await this.adapter.subscribe(allDevicesTopic('telemetry'), (payload, topic) =>
        void this.onTelemetry(payload, topic),
      ),
    )
    this.unsubscribers.push(
      await this.adapter.subscribe(allDevicesTopic('heartbeat'), (payload, topic) =>
        void this.onHeartbeat(payload, topic),
      ),
    )
    this.unsubscribers.push(
      await this.adapter.subscribe(allDevicesTopic('ack'), (payload, topic) =>
        void this.onCommandAck(payload, topic),
      ),
    )
  }

  async stop(): Promise<void> {
    this.unsubscribers.forEach((u) => u())
    this.unsubscribers = []
    this.started = false
    await this.adapter.disconnect()
  }

  private async onTelemetry(raw: unknown, topic: string): Promise<void> {
    const route = parseDeviceTopic(topic)
    if (!route) return
    const parsed = telemetrySchema.safeParse(raw)
    if (!parsed.success) {
      console.warn('[INDUSTRAX] Rejected telemetry payload', parsed.error.flatten())
      return
    }
    const device = await this.repo.getDevice(route.hardwareDeviceId)
    if (!device || device.organizationId !== route.organizationId) {
      console.warn('[INDUSTRAX] Telemetry from unknown device', route.hardwareDeviceId)
      return
    }
    await this.ingestTelemetry(device, parsed.data)
  }

  /**
   * The single ingestion path used by both the DEMO simulator and the
   * production bridge. Never trusts client-provided ppm or safety status.
   */
  async ingestTelemetry(
    device: Device,
    payload: import('./validation').ValidatedTelemetry,
  ): Promise<IngestResult> {
    const timestampCheck = validateTimestamp(payload.timestamp)
    if (!timestampCheck.ok) {
      return { accepted: false, reason: timestampCheck.reason }
    }

    const calibration = device.calibration
    const estimatedPpm = estimatePpm(payload.raw_adc, calibration)
    const status = classifyReading(payload.raw_adc, device.thresholds, calibration)
    const receivedAt = new Date().toISOString()
    const reading: SensorReading = {
      id: uid('rdg'),
      organizationId: device.organizationId,
      deviceId: device.id,
      facilityId: device.facilityId,
      sensorType: payload.sensor_type,
      rawAdc: payload.raw_adc,
      voltage: payload.voltage ?? adcToVoltage(payload.raw_adc),
      estimatedPpm,
      gasType: payload.gas_type,
      status,
      temperature: payload.temperature ?? null,
      humidity: payload.humidity ?? null,
      calibrationStatus: calibration.status,
      source: payload.mode === 'demo' ? 'demo' : 'hardware',
      timestamp: payload.timestamp,
      receivedAt,
      dedupeKey: payload.message_id
        ? `${device.deviceId}:${payload.message_id}`
        : `${device.deviceId}:${payload.timestamp}:${payload.raw_adc}`,
    }

    const stored = await this.repo.insertReading(reading)
    if (stored.id !== reading.id) {
      return { accepted: true, reason: 'duplicate_ignored', reading: stored }
    }

    await this.repo.updateDevice(device.id, {
      lastReadingAt: reading.timestamp,
      lastHeartbeat: reading.timestamp,
      status: 'online',
      source: reading.source,
    })

    await this.evaluateReading(device, reading)
    return { accepted: true, reading }
  }

  private async evaluateReading(device: Device, reading: SensorReading): Promise<void> {
    const alerts = await this.repo.listAlerts(device.organizationId)
    const active = alerts.filter((a) => a.status !== 'resolved')
    const activeDanger = active.find((a) => a.deviceId === device.id && a.type === 'gas_danger')
    const activeWarning = active.find((a) => a.deviceId === device.id && a.type === 'gas_warning')
    const activeFault = active.find((a) => a.deviceId === device.id && a.type === 'sensor_fault')

    if (reading.rawAdc <= 0) {
      if (!activeFault) {
        await this.raiseAlert({
          device,
          reading,
          type: 'sensor_fault',
          severity: 'warning',
          title: `Sensor fault — ${device.name}`,
          message:
            'The device reported a zero ADC value. The sensing element or ADC wiring may be faulty. Local safety logic is unaffected.',
          threshold: null,
        })
      }
      return
    }

    if (reading.status === 'danger') {
      if (!activeDanger) {
        await this.raiseAlert({
          device,
          reading,
          type: 'gas_danger',
          severity: 'critical',
          title: `Critical gas alert — ${device.name}`,
          message: `Raw reading ${fmtAdc(reading.rawAdc)} ADC exceeded the danger threshold of ${fmtAdc(device.thresholds.dangerAdc)} ADC. ${
            device.calibration.status === 'calibrated' && reading.estimatedPpm !== null
              ? `Calibrated estimate ${reading.estimatedPpm} ppm. `
              : 'Sensor is uncalibrated; only raw ADC is valid. '
          }Local alarm logic runs independently of the cloud.`,
          threshold: device.thresholds.dangerAdc,
          openIncident: true,
        })
      }
      return
    }

    if (reading.status === 'warning') {
      if (!activeDanger && !activeWarning) {
        await this.raiseAlert({
          device,
          reading,
          type: 'gas_warning',
          severity: 'warning',
          title: `Gas warning — ${device.name}`,
          message: `Raw reading ${fmtAdc(reading.rawAdc)} ADC exceeded the warning threshold of ${fmtAdc(device.thresholds.warningAdc)} ADC. ${
            device.calibration.status === 'calibrated' && reading.estimatedPpm !== null
              ? `Calibrated estimate ${reading.estimatedPpm} ppm.`
              : 'Sensor is uncalibrated; ppm is not reported.'
          }`,
          threshold: device.thresholds.warningAdc,
        })
      }
      return
    }

    // Deliberately do NOT auto-resolve active alerts when the reading falls.
    // Resolution is an explicit operator action.
    if (activeWarning && reading.status === 'safe') {
      const recent = activeWarning.notes.some(
        (note) => Date.now() - new Date(note.createdAt).getTime() < 10 * 60_000,
      )
      if (!recent) {
        await this.repo.addAlertNote(activeWarning.id, {
          id: uid('note'),
          authorId: 'system',
          authorName: 'Safety engine',
          body: 'Readings have returned below the warning threshold. Alert remains open pending operator verification.',
          createdAt: new Date().toISOString(),
        })
      }
    }
  }

  private async raiseAlert(input: {
    device: Device
    reading: SensorReading | null
    type: Alert['type']
    severity: Alert['severity']
    title: string
    message: string
    threshold: number | null
    openIncident?: boolean
  }): Promise<Alert> {
    const { device, reading } = input
    const now = new Date().toISOString()
    const alert: Alert = {
      id: uid('alt'),
      organizationId: device.organizationId,
      deviceId: device.id,
      facilityId: device.facilityId,
      type: input.type,
      severity: input.severity,
      status: 'new',
      title: input.title,
      message: input.message,
      readingId: reading?.id ?? null,
      readingValue: reading?.rawAdc ?? null,
      thresholdValue: input.threshold,
      source: reading?.source ?? 'system',
      createdAt: now,
      acknowledgedAt: null,
      acknowledgedBy: null,
      resolvedAt: null,
      resolvedBy: null,
      notes: [],
    }
    await this.repo.createAlert(alert)

    if (input.openIncident) {
      const incidents = await this.repo.listIncidents(device.organizationId)
      const reference = `INC-${new Date().getFullYear()}-${String(incidents.length + 1).padStart(4, '0')}`
      const incident: Incident = {
        id: uid('inc'),
        organizationId: device.organizationId,
        alertId: alert.id,
        deviceId: device.id,
        facilityId: device.facilityId,
        reference,
        title: input.title.replace(/^Critical gas alert — /, ''),
        summary: input.message,
        severity: 'critical',
        status: 'open',
        openedAt: now,
        closedAt: null,
        ownerId: null,
        ownerName: null,
        operatorNotes: '',
        rootCause: '',
        correctiveAction: '',
        timeline: [
          {
            id: uid('tl'),
            at: now,
            actor: 'Safety engine',
            action: 'Incident opened',
            detail: `Automatic incident created from ${input.type} on ${device.deviceId}.`,
          },
        ],
      }
      await this.repo.createIncident(incident)
    }

    await this.repo.logActivity({
      id: uid('act'),
      organizationId: device.organizationId,
      category: 'alert',
      actorId: null,
      actorName: 'Safety engine',
      message: input.title,
      detail: input.message,
      at: now,
      severity: input.severity === 'critical' ? 'critical' : 'warning',
    })

    const category: NotificationCategory =
      input.type === 'gas_danger'
        ? 'gas_danger'
        : input.type === 'gas_warning'
          ? 'gas_warning'
          : input.type === 'sensor_fault'
            ? 'system'
            : 'system'
    await this.notifyOrg(device.organizationId, {
      category,
      title: input.title,
      body: input.message,
      severity: input.severity,
      link: `/app/alerts`,
    })
    return alert
  }

  private async onHeartbeat(raw: unknown, topic: string): Promise<void> {
    const route = parseDeviceTopic(topic)
    if (!route) return
    const parsed = heartbeatSchema.safeParse(raw)
    if (!parsed.success) return
    const device = await this.repo.getDevice(route.hardwareDeviceId)
    if (!device || device.organizationId !== route.organizationId) return
    await this.recordHeartbeat(device, parsed.data)
  }

  async recordHeartbeat(
    device: Device,
    payload: { timestamp: string; rssi?: number | null; uptime_seconds?: number | null; firmware_version?: string; mode: 'demo' | 'live' },
  ): Promise<void> {
    await this.repo.insertHeartbeat({
      id: uid('hbt'),
      deviceId: device.id,
      organizationId: device.organizationId,
      at: payload.timestamp,
      rssi: payload.rssi ?? null,
      uptimeSeconds: payload.uptime_seconds ?? null,
      firmwareVersion: payload.firmware_version ?? device.firmwareVersion,
      source: payload.mode === 'demo' ? 'demo' : 'hardware',
    })
    if (device.status === 'offline') {
      await this.repo.updateDevice(device.id, { status: 'online', lastHeartbeat: payload.timestamp })
      await this.repo.logActivity({
        id: uid('act'),
        organizationId: device.organizationId,
        category: 'device',
        actorId: null,
        actorName: 'Heartbeat monitor',
        message: `${device.deviceId} reconnected`,
        detail: 'Heartbeat received. Existing offline alerts require operator resolution.',
        at: new Date().toISOString(),
        severity: 'info',
      })
      await this.notifyOrg(device.organizationId, {
        category: 'device_recovered',
        title: `${device.name} reconnected`,
        body: `${device.deviceId} is publishing heartbeats again. The previous offline alert remains open for review.`,
        severity: 'info',
        link: `/app/devices/${device.id}`,
      })
    } else {
      await this.repo.updateDevice(device.id, { status: 'online', lastHeartbeat: payload.timestamp })
    }
  }

  async sendCommand(params: {
    organizationId: string
    device: Device
    command: DeviceCommand['command']
    value: string
    actor: Profile
    role: Role
    settings: OrganizationSettings
  }): Promise<DeviceCommand> {
    const { device, command, value, actor, role, organizationId, settings } = params
    if (isSafetyCriticalCommand(command)) {
      throw new Error('Safety-critical commands are blocked by policy. Local hardware safety logic is authoritative.')
    }
    const definition = COMMAND_DEFINITIONS[command]
    if (!definition) throw new Error('Unsupported command.')
    if (!canIssueCommand(role, command)) {
      throw new Error('Your role is not authorized to issue this command.')
    }
    if (!definition.values.includes(value)) {
      throw new Error(`Invalid value for ${definition.label}.`)
    }

    const now = new Date()
    const timeoutAt = new Date(now.getTime() + settings.commandTimeoutSeconds * 1000).toISOString()
    const topic = deviceTopic(organizationId, device.deviceId, 'commands')
    const record: DeviceCommand = {
      id: uid('cmd'),
      organizationId,
      deviceId: device.id,
      command,
      value,
      requestedBy: actor.id,
      requestedByName: actor.fullName,
      status: 'pending',
      timestamp: now.toISOString(),
      sentAt: null,
      acknowledgedAt: null,
      executedAt: null,
      completedAt: null,
      timeoutAt,
      failureReason: null,
      requiresConfirmation: definition.requiresConfirmation,
      source: 'demo',
      mqttTopic: topic,
    }
    await this.repo.createCommand(record)
    await this.appendLog(record, 'info', `Command ${command} queued by ${actor.fullName}.`, actor.fullName)

    try {
      await this.adapter.publish(topic, {
        command_id: record.id,
        device_id: device.deviceId,
        command,
        value,
        requested_by: actor.id,
        timestamp: record.timestamp,
        status: 'pending',
        non_safety: definition.safetyClass === 'non_safety',
      })
      const sent = await this.repo.updateCommand(record.id, {
        status: 'sent',
        sentAt: new Date().toISOString(),
      })
      await this.appendLog(record, 'info', `Published to ${topic}. Awaiting device acknowledgment.`, 'MQTT adapter')
      await this.repo.logActivity({
        id: uid('act'),
        organizationId,
        category: 'command',
        actorId: actor.id,
        actorName: actor.fullName,
        message: `Command sent — ${definition.label}`,
        detail: `${device.deviceId} · ${value}. Awaiting device acknowledgment.`,
        at: new Date().toISOString(),
        severity: 'info',
      })
      return sent
    } catch (error) {
      const failed = await this.repo.updateCommand(record.id, {
        status: 'failed',
        failureReason: error instanceof Error ? error.message : 'Publish failed',
        completedAt: new Date().toISOString(),
      })
      await this.appendLog(record, 'error', 'Publish failed before delivery.', 'MQTT adapter')
      return failed
    }
  }

  private async onCommandAck(raw: unknown, topic: string): Promise<void> {
    const route = parseDeviceTopic(topic)
    if (!route) return
    const parsed = commandAckSchema.safeParse(raw)
    if (!parsed.success) return
    const ack = parsed.data
    const commands = await this.repo.listCommands(route.organizationId)
    const command = commands.find((c) => c.id === ack.command_id)
    if (!command) return
    const device = await this.repo.getDevice(command.deviceId)
    if (!device) return

    if (ack.status === 'acknowledged') {
      if (['acknowledged', 'executed'].includes(command.status)) return
      await this.repo.updateCommand(command.id, {
        status: 'acknowledged',
        acknowledgedAt: new Date().toISOString(),
      })
      await this.appendLog(command, 'info', 'Device acknowledged receipt; awaiting execution.', 'Device')
      return
    }

    if (ack.status === 'executed') {
      const now = new Date().toISOString()
      await this.repo.updateCommand(command.id, {
        status: 'executed',
        acknowledgedAt: command.acknowledgedAt ?? now,
        executedAt: now,
        completedAt: now,
        failureReason: null,
      })
      const patch: Partial<Device> = {}
      if (command.command === 'SET_AUX_FAN_STATE') {
        patch.actuatorState = { ...device.actuatorState, auxiliaryFan: command.value as 'ON' | 'OFF' }
      }
      if (command.command === 'SET_STATUS_LED_STATE') {
        patch.actuatorState = { ...device.actuatorState, statusLed: command.value as 'ON' | 'OFF' }
      }
      if (command.command === 'SET_SAMPLE_INTERVAL') {
        patch.sampleIntervalSeconds = Number(command.value)
      }
      if (Object.keys(patch).length > 0) await this.repo.updateDevice(device.id, patch)
      await this.appendLog(command, 'info', `Device reported successful execution (${command.value}).`, 'Device')
      await this.repo.logActivity({
        id: uid('act'),
        organizationId: command.organizationId,
        category: 'command',
        actorId: command.requestedBy,
        actorName: command.requestedByName,
        message: `Command executed — ${COMMAND_DEFINITIONS[command.command]?.label ?? command.command}`,
        detail: `${device.deviceId} confirmed ${command.value}.`,
        at: now,
        severity: 'info',
      })
      await this.notifyUser(command.organizationId, command.requestedBy, {
        category: 'command',
        title: 'Command executed',
        body: `${device.name} acknowledged and executed ${command.command} (${command.value}).`,
        severity: 'info',
        link: `/app/devices/${device.id}`,
      })
      return
    }

    const now = new Date().toISOString()
    await this.repo.updateCommand(command.id, {
      status: 'failed',
      failureReason: ack.detail ?? 'Device reported failure.',
      completedAt: now,
    })
    await this.appendLog(command, 'error', ack.detail ?? 'Device reported failure.', 'Device')
    await this.repo.logActivity({
      id: uid('act'),
      organizationId: command.organizationId,
      category: 'command',
      actorId: command.requestedBy,
      actorName: command.requestedByName,
      message: `Command failed — ${command.command}`,
      detail: ack.detail ?? 'Device rejected the command.',
      at: now,
      severity: 'warning',
    })
  }

  /** Watchdog: offline devices, stale telemetry, and command timeouts. */
  async healthCheck(orgId: string, settings: OrganizationSettings, force = false): Promise<void> {
    const now = Date.now()
    const last = this.lastHealthByOrg.get(orgId) ?? 0
    if (!force && now - last < 20_000) return
    this.lastHealthByOrg.set(orgId, now)
    this.lastHealthCheck = now

    const devices = await this.repo.listDevices(orgId)
    const latest = await this.repo.latestReadings(orgId)
    const latestByDevice = new Map(latest.map((r) => [r.deviceId, r]))
    const alerts = await this.repo.listAlerts(orgId)
    const active = alerts.filter((a) => a.status !== 'resolved')

    for (const device of devices) {
      const reading = latestByDevice.get(device.id) ?? null
      const heartbeatAge = device.lastHeartbeat
        ? (now - new Date(device.lastHeartbeat).getTime()) / 1000
        : Number.POSITIVE_INFINITY
      const isOffline = heartbeatAge > settings.offlineAfterSeconds
      const hasOfflineAlert = active.some((a) => a.deviceId === device.id && a.type === 'device_offline')

      if (isOffline) {
        if (device.status !== 'offline') {
          await this.repo.updateDevice(device.id, { status: 'offline' })
        }
        if (!hasOfflineAlert) {
          await this.repo.createAlert({
            id: uid('alt'),
            organizationId: orgId,
            deviceId: device.id,
            facilityId: device.facilityId,
            type: 'device_offline',
            severity: 'warning',
            status: 'new',
            title: `Device offline — ${device.name}`,
            message: `No heartbeat from ${device.deviceId} for ${Math.round(heartbeatAge)}s (limit ${settings.offlineAfterSeconds}s). Local alarm logic continues to operate on the device.`,
            readingId: null,
            readingValue: null,
            thresholdValue: null,
            source: 'system',
            createdAt: new Date().toISOString(),
            acknowledgedAt: null,
            acknowledgedBy: null,
            resolvedAt: null,
            resolvedBy: null,
            notes: [],
          })
          await this.repo.logActivity({
            id: uid('act'),
            organizationId: orgId,
            category: 'device',
            actorId: null,
            actorName: 'Heartbeat monitor',
            message: `${device.deviceId} went offline`,
            detail: `No heartbeat for ${Math.round(heartbeatAge)}s.`,
            at: new Date().toISOString(),
            severity: 'warning',
          })
          await this.notifyOrg(orgId, {
            category: 'device_offline',
            title: `Device offline — ${device.name}`,
            body: `${device.deviceId} has not sent a heartbeat for ${Math.round(heartbeatAge)}s. Cloud monitoring is blind to this device.`,
            severity: 'warning',
            link: `/app/devices/${device.id}`,
          })
        }
        continue
      }

      const readingAge = reading ? (now - new Date(reading.timestamp).getTime()) / 1000 : null
      const isStale = readingAge === null || readingAge > settings.staleAfterSeconds
      const hasStaleAlert = active.some((a) => a.deviceId === device.id && a.type === 'stale_data')
      if (isStale && !hasStaleAlert) {
        await this.repo.createAlert({
          id: uid('alt'),
          organizationId: orgId,
          deviceId: device.id,
          facilityId: device.facilityId,
          type: 'stale_data',
          severity: 'warning',
          status: 'new',
          title: `Stale telemetry — ${device.name}`,
          message: readingAge
            ? `Last sample is ${Math.round(readingAge)}s old, above the ${settings.staleAfterSeconds}s freshness limit. Heartbeat is current.`
            : 'No sensor reading has been received since the device was registered.',
          readingId: reading?.id ?? null,
          readingValue: reading?.rawAdc ?? null,
          thresholdValue: null,
          source: 'system',
          createdAt: new Date().toISOString(),
          acknowledgedAt: null,
          acknowledgedBy: null,
          resolvedAt: null,
          resolvedBy: null,
          notes: [],
        })
        await this.repo.logActivity({
          id: uid('act'),
          organizationId: orgId,
          category: 'device',
          actorId: null,
          actorName: 'Freshness monitor',
          message: `Stale telemetry — ${device.deviceId}`,
          detail: readingAge ? `Last reading ${Math.round(readingAge)}s old.` : 'No readings received.',
          at: new Date().toISOString(),
          severity: 'warning',
        })
        await this.notifyOrg(orgId, {
          category: 'device_offline',
          title: `Stale telemetry — ${device.name}`,
          body: 'The device is reachable but sensor samples are delayed. Treat the last known reading as unreliable.',
          severity: 'warning',
          link: `/app/devices/${device.id}`,
        })
      }
    }

    const commands = await this.repo.listCommands(orgId)
    for (const command of commands) {
      if (!['pending', 'sent'].includes(command.status)) continue
      if (new Date(command.timeoutAt).getTime() > now) continue
      await this.repo.updateCommand(command.id, {
        status: 'timed_out',
        completedAt: new Date().toISOString(),
        failureReason: `No device acknowledgment within ${settings.commandTimeoutSeconds}s.`,
      })
      await this.appendLog(command, 'error', 'Command timed out waiting for device acknowledgment.', 'Command supervisor')
      const device = devices.find((d) => d.id === command.deviceId)
      const hasAlert = active.some((a) => a.deviceId === command.deviceId && a.type === 'command_failed')
      if (!hasAlert) {
        await this.repo.createAlert({
          id: uid('alt'),
          organizationId: orgId,
          deviceId: command.deviceId,
          facilityId: device?.facilityId ?? null,
          type: 'command_failed',
          severity: 'warning',
          status: 'new',
          title: `Command timed out — ${device?.deviceId ?? command.deviceId}`,
          message: `${command.command} was not acknowledged within ${settings.commandTimeoutSeconds}s. The device may be offline or the actuator unavailable.`,
          readingId: null,
          readingValue: null,
          thresholdValue: null,
          source: 'system',
          createdAt: new Date().toISOString(),
          acknowledgedAt: null,
          acknowledgedBy: null,
          resolvedAt: null,
          resolvedBy: null,
          notes: [],
        })
      }
      await this.notifyUser(orgId, command.requestedBy, {
        category: 'command',
        title: 'Command timed out',
        body: `${command.command} was not acknowledged by the device.`,
        severity: 'warning',
        link: `/app/devices/${command.deviceId}`,
      })
    }
  }

  private async appendLog(
    command: DeviceCommand,
    level: CommandLog['level'],
    message: string,
    actor: string,
  ) {
    await this.repo.appendCommandLog({
      id: uid('clog'),
      commandId: command.id,
      organizationId: command.organizationId,
      at: new Date().toISOString(),
      level,
      message,
      actor,
    })
  }

  private async notifyOrg(
    orgId: string,
    input: {
      category: NotificationCategory
      title: string
      body: string
      severity: Alert['severity']
      link: string | null
    },
  ): Promise<void> {
    const members = await this.repo.listMembers(orgId)
    const activeMembers = members.filter((m) => m.status === 'active')
    if (activeMembers.length === 0) {
      await this.repo.createNotification(this.buildNotification(orgId, null, input))
      return
    }
    await Promise.all(
      activeMembers.map(async (member) => {
        try {
          const prefs = await this.repo.getNotificationPreferences(orgId, member.userId)
          if (!prefs.inApp || !prefs.categories[input.category]) return
          await this.repo.createNotification(this.buildNotification(orgId, member.userId, input))
        } catch {
          /* notification delivery must never break ingestion */
        }
      }),
    )
  }

  private async notifyUser(
    orgId: string,
    userId: string,
    input: {
      category: NotificationCategory
      title: string
      body: string
      severity: Alert['severity']
      link: string | null
    },
  ): Promise<void> {
    try {
      const prefs = await this.repo.getNotificationPreferences(orgId, userId)
      if (!prefs.inApp || !prefs.categories[input.category]) return
    } catch {
      /* default to delivering */
    }
    await this.repo.createNotification(this.buildNotification(orgId, userId, input))
  }

  private buildNotification(
    orgId: string,
    userId: string | null,
    input: {
      category: NotificationCategory
      title: string
      body: string
      severity: Alert['severity']
      link: string | null
    },
  ): AppNotification {
    return {
      id: uid('ntf'),
      organizationId: orgId,
      userId,
      category: input.category,
      title: input.title,
      body: input.body,
      link: input.link,
      read: false,
      createdAt: new Date().toISOString(),
      severity: input.severity,
    }
  }
}
