import type { MqttAdapter, MqttMessageHandler } from './MqttAdapter'

function topicMatches(pattern: string, topic: string): boolean {
  const p = pattern.split('/')
  const t = topic.split('/')
  for (let i = 0; i < p.length; i++) {
    if (p[i] === '#') return true
    if (i >= t.length) return false
    if (p[i] !== '+' && p[i] !== t[i]) return false
  }
  return p.length === t.length
}

interface Subscription {
  pattern: string
  handler: MqttMessageHandler
}

/**
 * In-memory MQTT transport for DEMO MODE. Implements topic wildcards and
 * asynchronous delivery so the simulator and command agent use the same
 * topic contract as a real broker.
 */
export class MockMqttAdapter implements MqttAdapter {
  readonly kind = 'mock'
  private connected = false
  private subscriptions: Subscription[] = []
  private connectionHandlers = new Set<(connected: boolean) => void>()
  private delivered = 0

  async connect(): Promise<void> {
    if (this.connected) return
    this.connected = true
    this.connectionHandlers.forEach((h) => h(true))
  }

  async disconnect(): Promise<void> {
    this.connected = false
    this.connectionHandlers.forEach((h) => h(false))
  }

  isConnected(): boolean {
    return this.connected
  }

  onConnectionChange(handler: (connected: boolean) => void): () => void {
    this.connectionHandlers.add(handler)
    return () => this.connectionHandlers.delete(handler)
  }

  async subscribe(pattern: string, handler: MqttMessageHandler): Promise<() => void> {
    const subscription: Subscription = { pattern, handler }
    this.subscriptions.push(subscription)
    return () => {
      this.subscriptions = this.subscriptions.filter((s) => s !== subscription)
    }
  }

  async publish(topic: string, payload: unknown): Promise<void> {
    if (!this.connected) {
      throw new Error('MQTT adapter is not connected')
    }
    this.delivered += 1
    const targets = this.subscriptions.filter((s) => topicMatches(s.pattern, topic))
    await Promise.all(
      targets.map(
        (subscription) =>
          new Promise<void>((resolve) => {
            setTimeout(() => {
              try {
                subscription.handler(payload, topic)
              } catch (error) {
                console.warn('[INDUSTRAX] Mock MQTT handler error', error)
              }
              resolve()
            }, 5)
          }),
      ),
    )
  }

  stats() {
    return { delivered: this.delivered, subscriptions: this.subscriptions.length }
  }
}
