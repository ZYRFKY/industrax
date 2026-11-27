import { env } from '@/lib/env'
import { DemoRepository } from '@/services/demo/DemoRepository'
import { SupabaseRepository } from '@/services/supabase/SupabaseRepository'
import type { Repository } from '@/services/repository'
import { DemoDeviceAgent } from './DemoDeviceAgent'
import { IoTService } from './IoTService'
import { MockMqttAdapter } from './MockMqttAdapter'
import { SensorSimulator } from './SensorSimulator'

export const isDemoMode = !env.supabaseConfigured

export const repository: Repository = isDemoMode
  ? new DemoRepository()
  : new SupabaseRepository()

export const mqttAdapter = new MockMqttAdapter()
export const iotService = new IoTService(repository, mqttAdapter)
export const demoDeviceAgent = new DemoDeviceAgent(repository, mqttAdapter)
export const simulator = new SensorSimulator(repository, mqttAdapter, iotService)

let bootPromise: Promise<void> | null = null

/** Boots the DEMO transport once. The simulator is scoped to the signed-in organization. */
export function bootRuntime(): Promise<void> {
  if (!isDemoMode) return Promise.resolve()
  if (!bootPromise) {
    bootPromise = (async () => {
      await mqttAdapter.connect()
      await iotService.start()
      await demoDeviceAgent.start()
    })()
  }
  return bootPromise
}

export type RuntimeMode = 'demo' | 'live' | 'disconnected'

export function currentSystemMode(): RuntimeMode {
  if (isDemoMode) return 'demo'
  if (typeof navigator !== 'undefined' && !navigator.onLine) return 'disconnected'
  return 'live'
}
