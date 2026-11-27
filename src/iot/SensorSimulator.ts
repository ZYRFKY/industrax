import type { Device, Organization } from '@/lib/types'
import { clamp, uid } from '@/lib/utils'
import type { Repository } from '@/services/repository'
import type { MqttAdapter } from './MqttAdapter'
import type { IoTService } from './IoTService'
import { deviceTopic } from './topics'

export type SimScenario =
  | 'normal'
  | 'rising'
  | 'warning'
  | 'danger'
  | 'recovering'
  | 'offline'
  | 'stale'

export interface SimulatorLogEntry {
  id: string
  at: string
  level: 'info' | 'warn' | 'error'
  message: string
}

export interface SimulatorSnapshot {
  running: boolean
  speed: 1 | 2 | 4
  scenarios: Record<string, SimScenario>
  values: Record<string, number>
  tickCount: number
  lastTick: string | null
  startedAt: string | null
  log: SimulatorLogEntry[]
}

interface PersistedState extends SimulatorSnapshot {
  version: 2
}

const STORAGE_KEY = 'industrax.sim.state.v2'
const LEADER_KEY = 'industrax.sim.leader.v2'
const TICK_MS = 4000

const SCENARIO_LABEL: Record<SimScenario, string> = {
  normal: 'Normal',
  rising: 'Rising',
  warning: 'Warning',
  danger: 'Danger',
  recovering: 'Recovering',
  offline: 'Offline',
  stale: 'Stale telemetry',
}

export const SIM_SCENARIO_LABEL = SCENARIO_LABEL

const DEFAULT_SCENARIOS: Record<string, SimScenario> = {
  dev_003: 'offline',
  dev_004: 'warning',
  dev_005: 'stale',
}

/**
 * DEMO ONLY. Generates MQTT telemetry for registered demo devices. Readings
 * are labelled `mode: "demo"` and travel through the real ingestion and alert
 * pipeline — they are never mixed with hardware readings.
 */
export class SensorSimulator {
  private state: SimulatorSnapshot
  private listeners = new Set<() => void>()
  private timer: number | null = null
  private tabId = uid('tab')
  private tickInFlight = false
  private deviceCache: Device[] = []
  private cacheAt = 0
  private orgCache: Organization | null = null
  private organizationId: string | null = null

  constructor(
    private readonly repo: Repository,
    private readonly adapter: MqttAdapter,
    private readonly iot: IoTService,
  ) {
    this.state = this.load()
    window.addEventListener('beforeunload', () => this.releaseLeadership())
  }

  private load(): SimulatorSnapshot {
    try {
      const raw = localStorage.getItem(STORAGE_KEY)
      if (raw) {
        const parsed = JSON.parse(raw) as PersistedState
        if (parsed.version === 2) {
          return {
            running: parsed.running,
            speed: parsed.speed,
            scenarios: parsed.scenarios ?? {},
            values: parsed.values ?? {},
            tickCount: parsed.tickCount ?? 0,
            lastTick: parsed.lastTick ?? null,
            startedAt: parsed.startedAt ?? null,
            log: (parsed.log ?? []).slice(0, 80),
          }
        }
      }
    } catch {
      /* fall through to defaults */
    }
    return {
      running: true,
      speed: 1,
      scenarios: { ...DEFAULT_SCENARIOS },
      values: {},
      tickCount: 0,
      lastTick: null,
      startedAt: new Date().toISOString(),
      log: [
        {
          id: uid('slog'),
          at: new Date().toISOString(),
          level: 'info',
          message: 'DEMO simulator initialised. Telemetry is simulated and labelled.',
        },
      ],
    }
  }

  getState(): SimulatorSnapshot {
    return this.state
  }

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  private commit(patch: Partial<SimulatorSnapshot>, log?: Omit<SimulatorLogEntry, 'id' | 'at'>) {
    const next: SimulatorSnapshot = {
      ...this.state,
      ...patch,
      log: log
        ? [{ id: uid('slog'), at: new Date().toISOString(), ...log }, ...this.state.log].slice(0, 80)
        : this.state.log,
    }
    this.state = next
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...next, version: 2 }))
    } catch {
      /* quota — non fatal for the demo */
    }
    this.listeners.forEach((l) => l())
  }

  async ensureRunning(orgId: string | null): Promise<void> {
    if (!orgId) {
      this.pauseTimerOnly()
      return
    }
    if (this.organizationId && this.organizationId !== orgId) {
      this.pauseTimerOnly()
      this.deviceCache = []
      this.orgCache = null
    }
    this.organizationId = orgId
    if (this.state.running) {
      this.startTimer()
      void this.tick()
    }
  }

  getOrganizationId(): string | null {
    return this.organizationId
  }

  start(): void {
    this.commit(
      { running: true, startedAt: this.state.startedAt ?? new Date().toISOString() },
      { level: 'info', message: 'Simulation started. Publishing DEMO telemetry.' },
    )
    if (this.organizationId) this.startTimer()
    void this.tick(true)
  }

  pause(): void {
    this.commit({ running: false }, { level: 'warn', message: 'Simulation paused. Devices will become stale/offline.' })
    this.pauseTimerOnly()
  }

  setSpeed(speed: 1 | 2 | 4): void {
    this.commit({ speed }, { level: 'info', message: `Simulation speed set to ${speed}×.` })
    if (this.state.running) {
      this.pauseTimerOnly()
      this.startTimer()
    }
  }

  setScenario(deviceId: string, scenario: SimScenario): void {
    const scenarios = { ...this.state.scenarios, [deviceId]: scenario }
    const values = { ...this.state.values }
    if (scenario === 'offline') {
      // Stop publishing; the watchdog marks the device offline after the limit.
    }
    this.commit(
      { scenarios, values },
      { level: scenario === 'danger' ? 'warn' : 'info', message: `${deviceId}: ${SCENARIO_LABEL[scenario]} scenario activated.` },
    )
    void this.tick(true)
  }

  async resetSimulation(): Promise<void> {
    this.commit(
      {
        scenarios: {},
        values: {},
        tickCount: 0,
        lastTick: null,
        startedAt: new Date().toISOString(),
        log: [
          {
            id: uid('slog'),
            at: new Date().toISOString(),
            level: 'info',
            message: 'Simulator reset. Scenario values cleared.',
          },
        ],
      },
      undefined,
    )
    await this.tick(true)
  }

  private startTimer() {
    if (this.timer !== null || !this.organizationId) return
    this.timer = window.setInterval(() => {
      void this.tick()
    }, TICK_MS / this.state.speed)
  }

  private pauseTimerOnly() {
    if (this.timer !== null) {
      window.clearInterval(this.timer)
      this.timer = null
    }
  }

  private isLeader(): boolean {
    const now = Date.now()
    try {
      const raw = localStorage.getItem(LEADER_KEY)
      const lock = raw ? (JSON.parse(raw) as { tabId: string; at: number }) : null
      if (!lock || lock.tabId === this.tabId || now - lock.at > 10_000) {
        localStorage.setItem(LEADER_KEY, JSON.stringify({ tabId: this.tabId, at: now }))
        return true
      }
      return false
    } catch {
      return true
    }
  }

  private releaseLeadership() {
    try {
      const raw = localStorage.getItem(LEADER_KEY)
      if (!raw) return
      const lock = JSON.parse(raw) as { tabId: string }
      if (lock.tabId === this.tabId) localStorage.removeItem(LEADER_KEY)
    } catch {
      /* ignore */
    }
  }

  private async loadContext(force = false): Promise<{ devices: Device[]; org: Organization } | null> {
    if (!this.organizationId) return null
    try {
      if (force || this.deviceCache.length === 0 || Date.now() - this.cacheAt > 15_000) {
        this.deviceCache = await this.repo.listDevices(this.organizationId)
        this.cacheAt = Date.now()
      }
      if (!this.orgCache || force) {
        this.orgCache = await this.repo.getOrganization(this.organizationId)
      }
      return { devices: this.deviceCache, org: this.orgCache }
    } catch (error) {
      console.warn('[INDUSTRAX] Simulator context load failed', error)
      return null
    }
  }

  async tick(force = false): Promise<void> {
    if (!this.organizationId) return
    if (!this.state.running && !force) return
    if (this.tickInFlight) return
    if (!this.isLeader()) return
    this.tickInFlight = true
    try {
      const context = await this.loadContext()
      if (!context) return
      const { devices, org } = context
      const now = Date.now()
      const values = { ...this.state.values }
      const scenarios = { ...this.state.scenarios }

      for (const device of devices) {
        if (!device.active) continue
        const scenario = scenarios[device.id] ?? (device.status === 'offline' ? 'offline' : 'normal')
        scenarios[device.id] = scenario
        const baseline = this.baselineFor(device)
        if (values[device.id] === undefined) values[device.id] = baseline

        const topicBase = deviceTopic(org.id, device.deviceId, 'telemetry')
        const heartbeatTopic = deviceTopic(org.id, device.deviceId, 'heartbeat')

        if (scenario === 'offline') {
          continue
        }

        // Heartbeat is sent for stale mode so the device is reachable but data is late.
        await this.adapter.publish(heartbeatTopic, {
          device_id: device.deviceId,
          timestamp: new Date(now).toISOString(),
          rssi: -52 - Math.round(Math.random() * 18),
          uptime_seconds: Math.round((now - new Date(device.installationDate).getTime()) / 1000),
          firmware_version: device.firmwareVersion,
          mode: 'demo',
        })

        if (scenario === 'stale') continue

        const target = this.targetFor(scenario, device, baseline)
        const rate =
          scenario === 'rising' ? 0.05 : scenario === 'warning' || scenario === 'danger' ? 0.3 : 0.16
        const noise = scenario === 'danger' ? 42 : scenario === 'warning' ? 30 : 16
        let value = values[device.id] ?? baseline
        value += (target - value) * rate + (Math.random() - 0.5) * noise
        value = clamp(value, 100, 4095)
        values[device.id] = value

        await this.adapter.publish(topicBase, {
          device_id: device.deviceId,
          sensor_type: device.sensorType,
          raw_adc: Math.round(value),
          voltage: null,
          estimated_ppm: null,
          gas_type: 'combustible_gas',
          status: undefined,
          temperature: null,
          humidity: null,
          calibration_status: device.calibration.status,
          timestamp: new Date(now).toISOString(),
          mode: 'demo',
          message_id: uid('msg'),
          rssi: -55,
          uptime_seconds: Math.round((now - new Date(device.installationDate).getTime()) / 1000),
          firmware_version: device.firmwareVersion,
        })
      }

      const tickCount = this.state.tickCount + 1
      this.commit({
        values,
        scenarios,
        tickCount,
        lastTick: new Date().toISOString(),
      })

      if (tickCount % 5 === 0) {
        await this.iot.healthCheck(org.id, org.settings)
      }
    } catch (error) {
      this.commit({}, {
        level: 'error',
        message: error instanceof Error ? error.message : 'Simulator tick failed',
      })
    } finally {
      this.tickInFlight = false
    }
  }

  private baselineFor(device: Device): number {
    if (device.calibration.cleanAirAdc) return device.calibration.cleanAirAdc + 55
    return Math.max(240, Math.round(device.thresholds.warningAdc * 0.42))
  }

  private targetFor(scenario: SimScenario, device: Device, baseline: number): number {
    switch (scenario) {
      case 'warning':
        return device.thresholds.warningAdc + 140
      case 'danger':
        return device.thresholds.dangerAdc + 220
      case 'rising':
        return device.thresholds.warningAdc + 80
      case 'recovering':
      case 'normal':
      default:
        return baseline
    }
  }
}
