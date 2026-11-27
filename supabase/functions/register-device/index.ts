import { corsHeaders, json, options } from '../_shared/cors.ts'
import { adminClient, requireOrgRole, requireUser } from '../_shared/supabase.ts'

type RegisterDeviceInput = {
  organizationId?: string
  deviceId?: string
  name?: string
  facilityId?: string
  hardwareType?: string
  sensorType?: string
  location?: string
  description?: string
  firmwareVersion?: string
  installationDate?: string
  warningAdc?: number
  dangerAdc?: number
}

const deviceIdPattern = /^[A-Za-z0-9_-]{3,64}$/
const datePattern = /^\d{4}-\d{2}-\d{2}$/

function fail(message: string, status = 400) {
  return json({ error: message }, status)
}

function text(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value.trim() : fallback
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

  let input: RegisterDeviceInput
  try {
    input = await request.json()
  } catch {
    return fail('Request body must be JSON.')
  }

  const organizationId = text(input?.organizationId)
  const deviceId = text(input?.deviceId)
  const name = text(input?.name)
  const facilityId = text(input?.facilityId)
  const hardwareType = text(input?.hardwareType, 'ESP32-WROOM-32')
  const sensorType = text(input?.sensorType, 'MQ-2')
  const location = text(input?.location)
  const description = text(input?.description)
  const firmwareVersion = text(input?.firmwareVersion, 'unknown')
  const installationDate = text(input?.installationDate, new Date().toISOString().slice(0, 10))
  const warningAdc = input?.warningAdc
  const dangerAdc = input?.dangerAdc

  if (!organizationId || !deviceId || !name || !facilityId) return fail('organizationId, deviceId, name, and facilityId are required.')
  if (!deviceIdPattern.test(deviceId)) return fail('deviceId must contain only letters, numbers, underscores, or hyphens.')
  if (name.length > 120 || hardwareType.length > 120 || sensorType.length > 32 || location.length > 240 || description.length > 1000) {
    return fail('One or more device fields exceed the permitted length.')
  }
  if (!datePattern.test(installationDate) || Number.isNaN(Date.parse(`${installationDate}T00:00:00Z`))) {
    return fail('installationDate must be an ISO date (YYYY-MM-DD).')
  }
  if (!Number.isInteger(warningAdc) || !Number.isInteger(dangerAdc) || warningAdc < 1 || dangerAdc > 4095 || dangerAdc <= warningAdc) {
    return fail('warningAdc and dangerAdc must be integers between 1 and 4095, with dangerAdc greater than warningAdc.')
  }

  try {
    await requireOrgRole(auth.client, organizationId, auth.user.id, ['ORG_ADMIN', 'SUPER_ADMIN'])
  } catch (error) {
    return fail(error instanceof Error ? error.message : 'Organization administrator access required.', 403)
  }

  const sb = adminClient()
  const { data: facility, error: facilityError } = await sb
    .from('facilities')
    .select('id')
    .eq('id', facilityId)
    .eq('organization_id', organizationId)
    .maybeSingle()
  if (facilityError) return fail(facilityError.message, 500)
  if (!facility) return fail('The selected facility does not belong to this organization.', 400)

  const { data: device, error } = await sb
    .from('devices')
    .insert({
      organization_id: organizationId,
      facility_id: facilityId,
      device_id: deviceId,
      name,
      hardware_type: hardwareType,
      sensor_type: sensorType,
      location,
      description,
      firmware_version: firmwareVersion,
      installation_date: installationDate,
      status: 'offline',
      source: 'hardware',
      active: true,
      thresholds: {
        warningAdc,
        dangerAdc,
        warningPpm: null,
        dangerPpm: null,
      },
      calibration: {
        status: 'uncalibrated',
        cleanAirAdc: null,
        referencePpm: null,
        referenceAdc: null,
        slope: null,
        calibratedAt: null,
        calibratedBy: null,
        notes: null,
      },
    })
    .select('*')
    .single()

  if (error || !device) {
    if (error?.code === '23505') return fail('A device with this identifier already exists in the organization.', 409)
    return fail(error?.message ?? 'Unable to register device.', 500)
  }

  await sb.from('activity_logs').insert({
    organization_id: organizationId,
    actor_id: auth.user.id,
    actor_name: auth.user.email ?? 'Organization administrator',
    category: 'device',
    message: `Device registered — ${name}`,
    detail: `${deviceId} · ${sensorType} · waiting for first heartbeat.`,
    severity: 'info',
  })

  return new Response(JSON.stringify({ device }), {
    status: 201,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  })
})
