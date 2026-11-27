import { json, options } from '../_shared/cors.ts'
import { dispatchNotifications } from '../_shared/notifications.ts'
import { adminClient, getEnv } from '../_shared/supabase.ts'

type HeartbeatPayload = {
  organization_id?: string
  device_id?: string
  timestamp?: string
  rssi?: number | null
  uptime_seconds?: number | null
  firmware_version?: string
  mode?: 'demo' | 'live'
}

function fail(message: string, status = 400) {
  return json({ error: message }, status)
}

function numberOrNull(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null
}

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return options()
  if (request.method !== 'POST') return fail('POST required.', 405)
  const expected = getEnv('INGEST_SHARED_SECRET')
  if (request.headers.get('x-ingest-secret') !== expected) return fail('Invalid ingestion credential.', 401)

  let payload: HeartbeatPayload
  try {
    payload = await request.json()
  } catch {
    return fail('Request body must be JSON.')
  }

  const organizationId = typeof payload?.organization_id === 'string' ? payload.organization_id.trim() : ''
  const deviceId = typeof payload?.device_id === 'string' ? payload.device_id.trim() : ''
  const timestamp = typeof payload?.timestamp === 'string' ? new Date(payload.timestamp) : new Date(Number.NaN)
  if (!organizationId || !deviceId || Number.isNaN(timestamp.getTime())) return fail('organization_id, device_id, and a valid timestamp are required.')
  if (timestamp.getTime() > Date.now() + 300_000 || timestamp.getTime() < Date.now() - 86_400_000) {
    return fail('Heartbeat timestamp outside the accepted clock window.')
  }
  const rssi = numberOrNull(payload.rssi)
  const uptimeSeconds = numberOrNull(payload.uptime_seconds)
  if (rssi !== null && (rssi < -150 || rssi > 0)) return fail('rssi is outside the accepted range.')
  if (uptimeSeconds !== null && (uptimeSeconds < 0 || uptimeSeconds > 31_536_000)) return fail('uptime_seconds is outside the accepted range.')

  const sb = adminClient()
  const { data: device, error: deviceError } = await sb
    .from('devices')
    .select('id,organization_id,device_id,name,facility_id,status,firmware_version')
    .eq('organization_id', organizationId)
    .eq('device_id', deviceId)
    .eq('active', true)
    .maybeSingle()
  if (deviceError) return fail(deviceError.message, 500)
  if (!device) return fail('Unknown or inactive device.', 404)

  const source = payload.mode === 'demo' ? 'demo' : 'hardware'
  const at = timestamp.toISOString()
  const { error: heartbeatError } = await sb.from('device_heartbeats').insert({
    organization_id: organizationId,
    device_id: device.id,
    at,
    rssi,
    uptime_seconds: uptimeSeconds,
    firmware_version: typeof payload.firmware_version === 'string' && payload.firmware_version.trim()
      ? payload.firmware_version.trim().slice(0, 32)
      : device.firmware_version,
    source,
  })
  if (heartbeatError) return fail(heartbeatError.message, 500)

  const update: Record<string, unknown> = {
    last_heartbeat: at,
    status: 'online',
    source,
  }
  if (typeof payload.firmware_version === 'string' && payload.firmware_version.trim()) {
    update.firmware_version = payload.firmware_version.trim().slice(0, 32)
  }
  const { error: updateError } = await sb.from('devices').update(update).eq('id', device.id)
  if (updateError) return fail(updateError.message, 500)

  if (device.status === 'offline') {
    const { data: activeRecovery } = await sb
      .from('alerts')
      .select('id')
      .eq('organization_id', organizationId)
      .eq('device_id', device.id)
      .eq('type', 'device_recovered')
      .neq('status', 'resolved')
      .limit(1)
    if (!activeRecovery || activeRecovery.length === 0) {
      const title = `${device.name} reconnected`
      const message = `${device.device_id} published a heartbeat after being marked offline. Existing offline alerts remain open for operator review.`
      await sb.from('alerts').insert({
        organization_id: organizationId,
        device_id: device.id,
        facility_id: device.facility_id,
        type: 'device_recovered',
        severity: 'info',
        status: 'new',
        title,
        message,
        source,
        notes: [],
      })
      await sb.from('activity_logs').insert({
        organization_id: organizationId,
        category: 'device',
        actor_name: 'Heartbeat monitor',
        message: title,
        detail: message,
        severity: 'info',
      })
      try {
        await dispatchNotifications(sb, {
          organizationId,
          category: 'device_recovered',
          title,
          body: message,
          link: `/app/devices/${device.id}`,
          severity: 'info',
        })
      } catch {
        // A notification provider outage must not reject a valid heartbeat.
      }
    }
  }

  return json({ accepted: true, device_id: device.device_id, timestamp: at }, 201)
})
