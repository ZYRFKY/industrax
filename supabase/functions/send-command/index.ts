import { corsHeaders, json, options } from '../_shared/cors.ts'
import {
  adminClient,
  optionalEnv,
  profileForUser,
  requireOrgRole,
  requireUser,
} from '../_shared/supabase.ts'

type CommandInput = {
  organizationId?: string
  deviceId?: string
  command?: string
  value?: string
}

const commandDefinitions: Record<
  string,
  { values: string[]; allowedRoles: string[]; requiresConfirmation: boolean; safetyClass: 'non_safety' | 'diagnostic' | 'maintenance' }
> = {
  SET_AUX_FAN_STATE: {
    values: ['ON', 'OFF'],
    allowedRoles: ['ORG_ADMIN', 'SUPER_ADMIN', 'OPERATOR'],
    requiresConfirmation: true,
    safetyClass: 'non_safety',
  },
  SET_STATUS_LED_STATE: {
    values: ['ON', 'OFF'],
    allowedRoles: ['ORG_ADMIN', 'SUPER_ADMIN', 'OPERATOR'],
    requiresConfirmation: false,
    safetyClass: 'non_safety',
  },
  REQUEST_SELF_TEST: {
    values: ['RUN'],
    allowedRoles: ['ORG_ADMIN', 'SUPER_ADMIN', 'OPERATOR'],
    requiresConfirmation: false,
    safetyClass: 'diagnostic',
  },
  SET_SAMPLE_INTERVAL: {
    values: ['5', '10', '30', '60'],
    allowedRoles: ['ORG_ADMIN', 'SUPER_ADMIN'],
    requiresConfirmation: false,
    safetyClass: 'diagnostic',
  },
  REBOOT_DEVICE: {
    values: ['CONFIRM'],
    allowedRoles: ['ORG_ADMIN', 'SUPER_ADMIN'],
    requiresConfirmation: true,
    safetyClass: 'maintenance',
  },
}

function fail(message: string, status = 400) {
  return json({ error: message }, status)
}

function isHardwareId(value: string): boolean {
  return /^[A-Za-z0-9_-]{3,64}$/.test(value)
}

async function callBridge(
  url: string,
  secret: string,
  input: Record<string, unknown>,
): Promise<{ ok: boolean; detail: string }> {
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 5_000)
  try {
    const response = await fetch(url.replace(/\/$/, '') + '/command', {
      method: 'POST',
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        'x-bridge-secret': secret,
      },
      body: JSON.stringify(input),
    })
    const body = await response.text()
    return { ok: response.ok, detail: body.slice(0, 500) }
  } catch (error) {
    return { ok: false, detail: error instanceof Error ? error.message : 'Bridge request failed.' }
  } finally {
    clearTimeout(timeout)
  }
}

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return options()
  if (request.method !== 'POST') return fail('POST required.', 405)

  let auth: Awaited<ReturnType<typeof requireUser>>
  try {
    auth = await requireUser(request)
  } catch (error) {
    return fail(error instanceof Error ? error.message : 'Authentication required.', 401)
  }

  let input: CommandInput
  try {
    input = await request.json()
  } catch {
    return fail('Request body must be JSON.')
  }

  const organizationId = typeof input?.organizationId === 'string' ? input.organizationId.trim() : ''
  const deviceId = typeof input?.deviceId === 'string' ? input.deviceId.trim() : ''
  const commandName = typeof input?.command === 'string' ? input.command.trim() : ''
  const value = typeof input?.value === 'string' ? input.value.trim() : ''
  if (!organizationId || !deviceId || !commandName || !value) return fail('organizationId, deviceId, command, and value are required.')
  if (!isHardwareId(deviceId)) return fail('Invalid device identifier.')

  const definition = commandDefinitions[commandName]
  if (!definition) return fail('Unsupported command.')
  if (!definition.values.includes(value)) return fail('Invalid command value.')
  if (/shutdown|estop|emergency|ventilation|alarm|fire/i.test(commandName)) {
    return fail('Safety-critical commands are blocked. Local hardware safety logic is authoritative.', 403)
  }

  let role: string
  try {
    role = await requireOrgRole(auth.client, organizationId, auth.user.id, definition.allowedRoles)
  } catch (error) {
    return fail(error instanceof Error ? error.message : 'You are not authorized to issue this command.', 403)
  }

  const sb = adminClient()
  const { data: organization, error: organizationError } = await sb
    .from('organizations')
    .select('id,settings')
    .eq('id', organizationId)
    .maybeSingle()
  if (organizationError) return fail(organizationError.message, 500)
  if (!organization) return fail('Organization not found.', 404)

  let { data: device, error: deviceError } = await sb
    .from('devices')
    .select('id,organization_id,device_id,name,active')
    .eq('organization_id', organizationId)
    .eq('id', deviceId)
    .maybeSingle()
  if (deviceError) return fail(deviceError.message, 500)
  if (!device) {
    const result = await sb
      .from('devices')
      .select('id,organization_id,device_id,name,active')
      .eq('organization_id', organizationId)
      .eq('device_id', deviceId)
      .maybeSingle()
    device = result.data
    deviceError = result.error
  }
  if (deviceError) return fail(deviceError.message, 500)
  if (!device || !device.active) return fail('Unknown or inactive device.', 404)

  const profile = await profileForUser(auth.client, auth.user.id)
  const requestedByName = profile?.full_name ?? auth.user.user_metadata?.full_name ?? auth.user.email ?? 'INDUSTRAX user'
  const settings = (organization.settings ?? {}) as Record<string, unknown>
  const configuredTimeout = Number(settings.commandTimeoutSeconds ?? 30)
  const timeoutSeconds = Number.isFinite(configuredTimeout) ? Math.min(3600, Math.max(5, configuredTimeout)) : 30
  const timestamp = new Date()
  const timeoutAt = new Date(timestamp.getTime() + timeoutSeconds * 1000).toISOString()
  const mqttTopic = `industrax/${organizationId}/${device.device_id}/commands`

  const { data: command, error: commandError } = await sb
    .from('device_commands')
    .insert({
      organization_id: organizationId,
      device_id: device.id,
      command: commandName,
      value,
      requested_by: auth.user.id,
      requested_by_name: requestedByName,
      status: 'pending',
      timeout_at: timeoutAt,
      requires_confirmation: definition.requiresConfirmation,
      source: 'hardware',
      mqtt_topic: mqttTopic,
    })
    .select('*')
    .single()
  if (commandError || !command) return fail(commandError?.message ?? 'Unable to queue command.', 500)

  await sb.from('device_command_logs').insert({
    organization_id: organizationId,
    command_id: command.id,
    level: 'info',
    message: `Command ${commandName} queued by ${requestedByName}.`,
    actor: requestedByName,
  })
  await sb.from('activity_logs').insert({
    organization_id: organizationId,
    actor_id: auth.user.id,
    actor_name: requestedByName,
    category: 'command',
    message: `Command queued — ${commandName}`,
    detail: `${device.name} · ${value} · role ${role}`,
    severity: 'info',
  })

  let dispatch: 'queued' | 'sent' | 'failed' = 'queued'
  const bridgeUrl = optionalEnv('MQTT_BRIDGE_COMMAND_URL')
  const bridgeSecret = optionalEnv('BRIDGE_SHARED_SECRET')
  if (bridgeUrl && bridgeSecret) {
    const result = await callBridge(bridgeUrl, bridgeSecret, {
      command_id: command.id,
      organization_id: organizationId,
      device_id: device.device_id,
      topic: mqttTopic,
      command: commandName,
      value,
      requested_by: auth.user.id,
      requested_by_name: requestedByName,
      timestamp: timestamp.toISOString(),
      timeout_at: timeoutAt,
      non_safety: true,
    })
    if (result.ok) {
      dispatch = 'sent'
    } else {
      dispatch = 'failed'
      const failureReason = `MQTT bridge dispatch failed: ${result.detail}`
      await sb
        .from('device_commands')
        .update({ status: 'failed', failure_reason: failureReason, completed_at: new Date().toISOString() })
        .eq('id', command.id)
      await sb.from('device_command_logs').insert({
        organization_id: organizationId,
        command_id: command.id,
        level: 'error',
        message: failureReason,
        actor: 'MQTT bridge',
      })
    }
  }

  const { data: current } = await sb.from('device_commands').select('*').eq('id', command.id).maybeSingle()
  return new Response(JSON.stringify({ command: current ?? command, dispatch }), {
    status: 201,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  })
})
