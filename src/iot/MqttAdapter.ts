export type MqttMessageHandler = (payload: unknown, topic: string) => void

/**
 * Transport-agnostic MQTT contract.
 *
 * Production: the browser never holds broker credentials. Telemetry is
 * published by devices to the broker, consumed by the Node bridge, and written
 * to Supabase. Commands are authorized by the `send-command` Edge Function and
 * published by the server-only bridge.
 * The frontend talks to Supabase, not to the broker.
 *
 * Demo: `MockMqttAdapter` implements the same contract in-memory so the
 * simulator exercises the identical ingestion pipeline.
 */
export interface MqttAdapter {
  readonly kind: string
  connect(): Promise<void>
  disconnect(): Promise<void>
  publish(topic: string, payload: unknown): Promise<void>
  subscribe(topic: string, handler: MqttMessageHandler): Promise<() => void>
  isConnected(): boolean
  onConnectionChange(handler: (connected: boolean) => void): () => void
}
