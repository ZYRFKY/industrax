import { json, options } from '../_shared/cors.ts'
import { dispatchNotifications } from '../_shared/notifications.ts'
import { adminClient, optionalEnv } from '../_shared/supabase.ts'

function fail(message: string, status = 400) {
  return json({ error: message }, status)
}

function trusted(request: Request): boolean {
  const expected = optionalEnv('HEALTH_CHECK_SECRET') ?? optionalEnv('CRON_SECRET') ?? optionalEnv('INGEST_SHARED_SECRET')
  const bearer = request.headers.get('Authorization')?.replace(/^Bearer\s+/i, '') ?? ''
  const supplied = request.headers.get('x-internal-secret') ?? request.headers.get('x-ingest-secret') ?? bearer
  return Boolean(expected && supplied && expected === supplied)
}

function setting(settings: Record<string, unknown>, name: string, fallback: number, minimum: number, maximum: number): number {
  const value = Number(settings[name] ?? fallback)
  return Number.isFinite(value) ? Math.min(maximum, Math.max(minimum, value)) : fallback
}

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return options()
  if (request.method !== 'POST' && request.method !== 'GET') return fail('GET or POST required.', 405)
  if (!trusted(request)) return fail('Invalid scheduler credential.', 401)

  const sb = adminClient()
  const now = Date.now()
  const nowIso = new Date(now).toISOString()
  const { data: organizations, error: orgError } = await sb.from('organizations').select('id,settings')
  if (orgError) return fail(orgError.message, 500)

  let offlineCount = 0
  let staleCount = 0
  for (const organization of organizations ?? []) {
    const settings = (organization.settings ?? {}) as Record<string, unknown>
    const offlineAfter = setting(settings, 'offlineAfterSeconds', 300, 30, 86_400)
    const staleAfter = setting(settings, 'staleAfterSeconds', 180, 30, 86_400)
    const { data: devices, error: devicesError } = await sb
      .from('devices')
      .select('id,device_id,name,facility_id,status,last_heartbeat,created_at')
      .eq('organization_id', organization.id)
      .eq('active', true)
    if (devicesError) return fail(devicesError.message, 500)

    const { data: readings, error: readingsError } = await sb
      .from('sensor_readings')
      .select('id,device_id,raw_adc,timestamp')
      .eq('organization_id', organization.id)
      .order('timestamp', { ascending: false })
      .limit(Math.max(500, (devices?.length ?? 0) * 20))
    if (readingsError) return fail(readingsError.message, 500)
    const latestByDevice = new Map<string, Record<string, unknown>>()
    for (const reading of readings ?? []) {
      if (!latestByDevice.has(reading.device_id)) latestByDevice.set(reading.device_id, reading)
    }

    const { data: activeAlerts, error: alertsError } = await sb
      .from('alerts')
      .select('id,device_id,type')
      .eq('organization_id', organization.id)
      .neq('status', 'resolved')
    if (alertsError) return fail(alertsError.message, 500)

    for (const device of devices ?? []) {
      const heartbeatAt = device.last_heartbeat ? new Date(device.last_heartbeat).getTime() : null
      const createdAt = new Date(device.created_at).getTime()
      const heartbeatAge = heartbeatAt === null ? (now - createdAt) / 1000 : (now - heartbeatAt) / 1000
      const isOffline = heartbeatAge > offlineAfter
      const hasOfflineAlert = (activeAlerts ?? []).some((alert) => alert.device_id === device.id && alert.type === 'device_offline')

      if (isOffline) {
        if (device.status !== 'offline') await sb.from('devices').update({ status: 'offline' }).eq('id', device.id)
        if (!hasOfflineAlert) {
          const title = `Device offline — ${device.name}`
          const message = `No heartbeat from ${device.device_id} for ${Math.round(heartbeatAge)}s (limit ${offlineAfter}s). Local device safety logic continues independently.`
          await sb.from('alerts').insert({
            organization_id: organization.id,
            device_id: device.id,
            facility_id: device.facility_id,
            type: 'device_offline',
            severity: 'warning',
            status: 'new',
            title,
            message,
            source: 'system',
            notes: [],
          })
          await sb.from('activity_logs').insert({
            organization_id: organization.id,
            category: 'device',
            actor_name: 'Heartbeat monitor',
            message: title,
            detail: message,
            severity: 'warning',
          })
          try {
            await dispatchNotifications(sb, {
              organizationId: organization.id,
              category: 'device_offline',
              title,
              body: message,
              link: `/app/devices/${device.id}`,
              severity: 'warning',
            })
          } catch {
            // Monitoring state remains authoritative if notification delivery fails.
          }
          offlineCount += 1
        }
        continue
      }

      const reading = latestByDevice.get(device.id)
      const readingAt = typeof reading?.timestamp === 'string' ? new Date(reading.timestamp).getTime() : null
      const readingAge = readingAt === null ? (now - createdAt) / 1000 : (now - readingAt) / 1000
      const isStale = readingAge > staleAfter
      if (isStale) {
        if (device.status !== 'degraded') await sb.from('devices').update({ status: 'degraded' }).eq('id', device.id)
        const hasStaleAlert = (activeAlerts ?? []).some((alert) => alert.device_id === device.id && alert.type === 'stale_data')
        if (!hasStaleAlert) {
          const title = `Stale telemetry — ${device.name}`
          const message = reading
            ? `Last sample is ${Math.round(readingAge)}s old, above the ${staleAfter}s freshness limit. Treat the last value as unreliable.`
            : 'No sensor reading has been received since the device was registered.'
          await sb.from('alerts').insert({
            organization_id: organization.id,
            device_id: device.id,
            facility_id: device.facility_id,
            type: 'stale_data',
            severity: 'warning',
            status: 'new',
            title,
            message,
            reading_id: reading?.id ?? null,
            reading_value: reading?.raw_adc ?? null,
            source: 'system',
            notes: [],
          })
          await sb.from('activity_logs').insert({
            organization_id: organization.id,
            category: 'device',
            actor_name: 'Freshness monitor',
            message: title,
            detail: message,
            severity: 'warning',
          })
          try {
            await dispatchNotifications(sb, {
              organizationId: organization.id,
              category: 'device_offline',
              title,
              body: message,
              link: `/app/devices/${device.id}`,
              severity: 'warning',
            })
          } catch {
            // Monitoring state remains authoritative if notification delivery fails.
          }
          staleCount += 1
        }
      } else if (device.status === 'degraded') {
        await sb.from('devices').update({ status: 'online' }).eq('id', device.id)
      }
    }
  }

  return json({ checkedAt: nowIso, offlineAlertsCreated: offlineCount, staleAlertsCreated: staleCount })
})
