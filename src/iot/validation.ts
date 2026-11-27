import { z } from 'zod'

const isoString = z.string().refine((value) => !Number.isNaN(Date.parse(value)), {
  message: 'timestamp must be a valid ISO-8601 string',
})

export const telemetrySchema = z.object({
  device_id: z.string().min(3).max(64),
  sensor_type: z.string().min(2).max(32).default('MQ-2'),
  raw_adc: z.number().int().min(0).max(4095),
  voltage: z.number().min(0).max(5).nullable().optional(),
  estimated_ppm: z.number().min(0).max(100_000).nullable().optional(),
  gas_type: z.string().min(2).max(48).default('combustible_gas'),
  status: z.enum(['safe', 'warning', 'danger', 'unknown']).optional(),
  temperature: z.number().min(-60).max(150).nullable().optional(),
  humidity: z.number().min(0).max(100).nullable().optional(),
  calibration_status: z.enum(['uncalibrated', 'calibrated', 'expired']).optional(),
  timestamp: isoString,
  mode: z.enum(['demo', 'live']),
  message_id: z.string().max(128).optional(),
  rssi: z.number().min(-150).max(0).nullable().optional(),
  uptime_seconds: z.number().min(0).nullable().optional(),
  firmware_version: z.string().max(32).optional(),
})

export type ValidatedTelemetry = z.infer<typeof telemetrySchema>

export const heartbeatSchema = z.object({
  device_id: z.string().min(3).max(64),
  timestamp: isoString,
  rssi: z.number().min(-150).max(0).nullable().optional(),
  uptime_seconds: z.number().min(0).nullable().optional(),
  firmware_version: z.string().max(32).optional(),
  mode: z.enum(['demo', 'live']).default('live'),
})

export const commandAckSchema = z.object({
  command_id: z.string().min(3),
  device_id: z.string().min(3),
  status: z.enum(['acknowledged', 'executed', 'failed']),
  detail: z.string().max(500).optional(),
  timestamp: isoString.optional(),
})

export type CommandAck = z.infer<typeof commandAckSchema>

/** Rejects clock skew and replayed telemetry. */
export function validateTimestamp(timestamp: string): { ok: true } | { ok: false; reason: string } {
  const ts = Date.parse(timestamp)
  const delta = Date.now() - ts
  if (Number.isNaN(ts)) return { ok: false, reason: 'Invalid timestamp' }
  if (delta < -5 * 60_000) return { ok: false, reason: 'Timestamp is more than 5 minutes in the future' }
  if (delta > 24 * 3_600_000) return { ok: false, reason: 'Timestamp is older than 24 hours (replay protection)' }
  return { ok: true }
}
