import type { Device } from '@/lib/types'
import type { Repository } from '@/services/repository'
import type { MqttAdapter } from './MqttAdapter'
import { deviceTopic, parseDeviceTopic } from './topics'

/**
 * Emulates an ESP32's command agent in DEMO MODE.
 * It only ever acknowledges commands after a delay, and only for reachable
 * devices. An offline device produces no acknowledgment, so the command
 * supervisor transitions the command to `timed_out`.
 */
export class DemoDeviceAgent {
  private unsubscribe: (() => void) | null = null
  private timers = new Set<number>()
  private started = false

  constructor(
    private readonly repo: Repository,
    private readonly adapter: MqttAdapter,
  ) {}

  async start(): Promise<void> {
    if (this.started) return
    this.started = true
    this.unsubscribe = await this.adapter.subscribe('industrax/+/+/commands', (payload, topic) => {
      void this.handleCommand(payload, topic)
    })
  }

  stop(): void {
    this.unsubscribe?.()
    this.unsubscribe = null
    this.timers.forEach((timer) => window.clearTimeout(timer))
    this.timers.clear()
    this.started = false
  }

  private async handleCommand(raw: unknown, topic: string): Promise<void> {
    const route = parseDeviceTopic(topic)
    if (!route || typeof raw !== 'object' || raw === null) return
    const payload = raw as {
      command_id?: string
      device_id?: string
      command?: string
      value?: string
    }
    if (!payload.command_id || !payload.device_id) return

    const device: Device | null = await this.repo.getDevice(route.hardwareDeviceId)
    if (!device) return
    if (device.status === 'offline') return

    const ackTopic = deviceTopic(route.organizationId, route.hardwareDeviceId, 'ack')
    const ackDelay = 900 + Math.round(Math.random() * 800)
    const execDelay = ackDelay + 1100 + Math.round(Math.random() * 900)

    const ackTimer = window.setTimeout(() => {
      void this.adapter.publish(ackTopic, {
        command_id: payload.command_id,
        device_id: payload.device_id,
        status: 'acknowledged',
        timestamp: new Date().toISOString(),
      })
      this.timers.delete(ackTimer)
    }, ackDelay)
    this.timers.add(ackTimer)

    const execTimer = window.setTimeout(() => {
      void this.adapter.publish(ackTopic, {
        command_id: payload.command_id,
        device_id: payload.device_id,
        status: 'executed',
        detail: `${payload.command} applied locally (${payload.value}).`,
        timestamp: new Date().toISOString(),
      })
      this.timers.delete(execTimer)
    }, execDelay)
    this.timers.add(execTimer)
  }
}
