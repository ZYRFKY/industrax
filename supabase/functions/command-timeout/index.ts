import { json, options } from '../_shared/cors.ts'
import { dispatchNotifications } from '../_shared/notifications.ts'
import { adminClient, optionalEnv } from '../_shared/supabase.ts'

function fail(message: string, status = 400) {
  return json({ error: message }, status)
}

function trusted(request: Request): boolean {
  const expected =
    optionalEnv('COMMAND_TIMEOUT_SECRET') ??
    optionalEnv('CRON_SECRET') ??
    optionalEnv('INGEST_SHARED_SECRET')
  const bearer = request.headers.get('Authorization')?.replace(/^Bearer\s+/i, '') ?? ''
  const supplied = request.headers.get('x-internal-secret') ?? request.headers.get('x-ingest-secret') ?? bearer
  return Boolean(expected && supplied && expected === supplied)
}

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return options()
  if (request.method !== 'POST' && request.method !== 'GET') return fail('GET or POST required.', 405)
  if (!trusted(request)) return fail('Invalid scheduler credential.', 401)

  const sb = adminClient()
  const now = new Date().toISOString()
  const { data: commands, error } = await sb
    .from('device_commands')
    .select('*,devices(id,device_id,name,facility_id)')
    .in('status', ['pending', 'sent', 'acknowledged'])
    .lte('timeout_at', now)
    .order('timeout_at', { ascending: true })
    .limit(500)
  if (error) return fail(error.message, 500)

  let timedOut = 0
  for (const command of commands ?? []) {
    const reason =
      command.status === 'acknowledged'
        ? 'Device acknowledged the command but did not report execution before the timeout.'
        : 'No device acknowledgment was received before the timeout.'
    const { data: updated, error: updateError } = await sb
      .from('device_commands')
      .update({ status: 'timed_out', completed_at: now, failure_reason: reason })
      .eq('id', command.id)
      .in('status', ['pending', 'sent', 'acknowledged'])
      .select('*')
      .maybeSingle()
    if (updateError || !updated) continue
    timedOut += 1

    const device = Array.isArray(command.devices) ? command.devices[0] : command.devices
    const deviceName = device?.name ?? command.device_id
    const detail = `${command.command} was not completed within the configured timeout.`
    await sb.from('device_command_logs').insert({
      organization_id: command.organization_id,
      command_id: command.id,
      level: 'error',
      message: `${reason} ${detail}`,
      actor: 'Command supervisor',
    })
    await sb.from('activity_logs').insert({
      organization_id: command.organization_id,
      category: 'command',
      actor_id: command.requested_by,
      actor_name: command.requested_by_name,
      message: `Command timed out — ${command.command}`,
      detail: `${deviceName}: ${reason}`,
      severity: 'warning',
    })

    const { data: activeAlert } = await sb
      .from('alerts')
      .select('id')
      .eq('organization_id', command.organization_id)
      .eq('device_id', command.device_id)
      .eq('type', 'command_failed')
      .neq('status', 'resolved')
      .limit(1)
    if (!activeAlert || activeAlert.length === 0) {
      await sb.from('alerts').insert({
        organization_id: command.organization_id,
        device_id: command.device_id,
        facility_id: device?.facility_id ?? null,
        type: 'command_failed',
        severity: 'warning',
        status: 'new',
        title: `Command timed out — ${deviceName}`,
        message: `${command.command} was not acknowledged or completed before the timeout. Local device safety logic remains authoritative.`,
        source: 'system',
        notes: [],
      })
    }
    try {
      await dispatchNotifications(sb, {
        organizationId: command.organization_id,
        userId: command.requested_by,
        category: 'command',
        title: 'Command timed out',
        body: `${deviceName} did not complete ${command.command} before the timeout.`,
        link: `/app/devices/${command.device_id}`,
        severity: 'warning',
      })
    } catch {
      // The command state and alert remain authoritative if notification fails.
    }
  }

  return json({ processed: timedOut, checked: commands?.length ?? 0 })
})
