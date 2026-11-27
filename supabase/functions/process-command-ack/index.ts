import { json, options } from '../_shared/cors.ts'
import { dispatchNotifications } from '../_shared/notifications.ts'
import { adminClient, getEnv } from '../_shared/supabase.ts'

type AckPayload = {
  organization_id?: string
  device_id?: string
  command_id?: string
  status?: 'acknowledged' | 'executed' | 'failed'
  detail?: string
  timestamp?: string
}

function fail(message: string, status = 400) {
  return json({ error: message }, status)
}

function serverTimestamp(value: unknown): string {
  if (typeof value !== 'string') return new Date().toISOString()
  const parsed = new Date(value)
  return Number.isNaN(parsed.getTime()) ? new Date().toISOString() : parsed.toISOString()
}

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return options()
  if (request.method !== 'POST') return fail('POST required.', 405)
  const expected = getEnv('INGEST_SHARED_SECRET')
  if (request.headers.get('x-ingest-secret') !== expected) return fail('Invalid ingestion credential.', 401)

  let payload: AckPayload
  try {
    payload = await request.json()
  } catch {
    return fail('Request body must be JSON.')
  }

  const organizationId = typeof payload?.organization_id === 'string' ? payload.organization_id.trim() : ''
  const deviceId = typeof payload?.device_id === 'string' ? payload.device_id.trim() : ''
  const commandId = typeof payload?.command_id === 'string' ? payload.command_id.trim() : ''
  const status = payload?.status
  const detail = typeof payload?.detail === 'string' ? payload.detail.trim().slice(0, 500) : ''
  if (!organizationId || !deviceId || !commandId || !status) return fail('organization_id, device_id, command_id, and status are required.')

  const sb = adminClient()
  const { data: device, error: deviceError } = await sb
    .from('devices')
    .select('id,organization_id,device_id,name,facility_id,actuator_state')
    .eq('organization_id', organizationId)
    .eq('device_id', deviceId)
    .maybeSingle()
  if (deviceError) return fail(deviceError.message, 500)
  if (!device) return fail('Unknown device.', 404)

  const { data: command, error: commandError } = await sb
    .from('device_commands')
    .select('*')
    .eq('id', commandId)
    .eq('organization_id', organizationId)
    .maybeSingle()
  if (commandError) return fail(commandError.message, 500)
  if (!command) return fail('Unknown command.', 404)
  if (command.device_id !== device.id) return fail('Command/device mismatch.', 400)

  const now = serverTimestamp(payload.timestamp)
  const terminal = new Set(['executed', 'failed', 'timed_out', 'cancelled'])
  if (terminal.has(command.status)) {
    return json({ accepted: true, duplicate: true, command })
  }

  if (status === 'acknowledged') {
    const { data: updated, error } = await sb
      .from('device_commands')
      .update({ status: 'acknowledged', acknowledged_at: command.acknowledged_at ?? now })
      .eq('id', command.id)
      .select('*')
      .single()
    if (error || !updated) return fail(error?.message ?? 'Unable to update command.', 500)
    await sb.from('device_command_logs').insert({
      organization_id: organizationId,
      command_id: command.id,
      level: 'info',
      message: 'Device acknowledged receipt; awaiting execution.',
      actor: 'Device',
    })
    return json({ accepted: true, duplicate: false, command: updated })
  }

  if (status === 'executed') {
    const { data: updated, error } = await sb
      .from('device_commands')
      .update({
        status: 'executed',
        acknowledged_at: command.acknowledged_at ?? now,
        executed_at: now,
        completed_at: now,
        failure_reason: null,
      })
      .eq('id', command.id)
      .select('*')
      .single()
    if (error || !updated) return fail(error?.message ?? 'Unable to update command.', 500)

    const currentActuatorState = (device.actuator_state ?? { auxiliaryFan: 'OFF', statusLed: 'OFF' }) as Record<string, unknown>
    const devicePatch: Record<string, unknown> = {}
    if (command.command === 'SET_AUX_FAN_STATE' && ['ON', 'OFF'].includes(command.value)) {
      devicePatch.actuator_state = { ...currentActuatorState, auxiliaryFan: command.value }
    }
    if (command.command === 'SET_STATUS_LED_STATE' && ['ON', 'OFF'].includes(command.value)) {
      devicePatch.actuator_state = { ...currentActuatorState, statusLed: command.value }
    }
    if (command.command === 'SET_SAMPLE_INTERVAL' && ['5', '10', '30', '60'].includes(command.value)) {
      devicePatch.sample_interval_seconds = Number(command.value)
    }
    if (Object.keys(devicePatch).length > 0) await sb.from('devices').update(devicePatch).eq('id', device.id)

    await sb.from('device_command_logs').insert({
      organization_id: organizationId,
      command_id: command.id,
      level: 'info',
      message: `Device reported successful execution (${command.value}).`,
      actor: 'Device',
    })
    await sb.from('activity_logs').insert({
      organization_id: organizationId,
      category: 'command',
      actor_id: command.requested_by,
      actor_name: command.requested_by_name,
      message: `Command executed — ${command.command}`,
      detail: `${device.device_id} confirmed ${command.value}.`,
      severity: 'info',
    })
    try {
      await dispatchNotifications(sb, {
        organizationId,
        userId: command.requested_by,
        category: 'command',
        title: 'Command executed',
        body: `${device.name} acknowledged and executed ${command.command} (${command.value}).`,
        link: `/app/devices/${device.id}`,
        severity: 'info',
      })
    } catch {
      // Do not turn a confirmed hardware action into an API failure.
    }
    return json({ accepted: true, duplicate: false, command: updated })
  }

  const failureReason = detail || 'Device reported failure.'
  const { data: updated, error } = await sb
    .from('device_commands')
    .update({ status: 'failed', failure_reason: failureReason, completed_at: now })
    .eq('id', command.id)
    .select('*')
    .single()
  if (error || !updated) return fail(error?.message ?? 'Unable to update command.', 500)

  await sb.from('device_command_logs').insert({
    organization_id: organizationId,
    command_id: command.id,
    level: 'error',
    message: failureReason,
    actor: 'Device',
  })
  await sb.from('activity_logs').insert({
    organization_id: organizationId,
    category: 'command',
    actor_id: command.requested_by,
    actor_name: command.requested_by_name,
    message: `Command failed — ${command.command}`,
    detail: failureReason,
    severity: 'warning',
  })

  const { data: activeAlert } = await sb
    .from('alerts')
    .select('id')
    .eq('organization_id', organizationId)
    .eq('device_id', device.id)
    .eq('type', 'command_failed')
    .neq('status', 'resolved')
    .limit(1)
  if (!activeAlert || activeAlert.length === 0) {
    await sb.from('alerts').insert({
      organization_id: organizationId,
      device_id: device.id,
      facility_id: device.facility_id,
      type: 'command_failed',
      severity: 'warning',
      status: 'new',
      title: `Command failed — ${device.name}`,
      message: `${command.command} (${command.value}) was rejected by the device: ${failureReason}`,
      source: 'system',
      notes: [],
    })
  }
  try {
    await dispatchNotifications(sb, {
      organizationId,
      userId: command.requested_by,
      category: 'command',
      title: 'Command failed',
      body: `${device.name} rejected ${command.command} (${command.value}): ${failureReason}`,
      link: `/app/devices/${device.id}`,
      severity: 'warning',
    })
  } catch {
    // Notification failure does not change the device-reported result.
  }

  return json({ accepted: true, duplicate: false, command: updated })
})
