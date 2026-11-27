import { json, options } from '../_shared/cors.ts'
import { dispatchNotifications } from '../_shared/notifications.ts'
import { adminClient, getEnv } from '../_shared/supabase.ts'

type TelemetryPayload = {
  organization_id?: string
  device_id: string
  sensor_type: string
  raw_adc: number
  voltage?: number | null
  timestamp: string
  mode?: 'demo' | 'live'
  gas_type?: string
  temperature?: number | null
  humidity?: number | null
  message_id?: string
}

function fail(message: string, status = 400) {
  return json({ error: message }, status)
}

function numberOrNull(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null
}

function positiveNumberOrNull(value: unknown): number | null {
  const number = numberOrNull(value)
  return number !== null && number > 0 ? number : null
}

function classify(raw: number, thresholds: Record<string, unknown>, calibration: Record<string, unknown>) {
  const configuredWarning = Number(thresholds.warningAdc ?? 1800)
  const configuredDanger = Number(thresholds.dangerAdc ?? 2600)
  const warningAdc = Number.isFinite(configuredWarning) ? Math.min(4095, Math.max(1, configuredWarning)) : 1800
  const dangerAdc =
    Number.isFinite(configuredDanger) && configuredDanger > warningAdc
      ? Math.min(4095, Math.max(1, configuredDanger))
      : Math.min(4095, warningAdc + 1)
  const cleanAir = numberOrNull(calibration.cleanAirAdc)
  const reference = numberOrNull(calibration.referenceAdc)
  const referencePpm = numberOrNull(calibration.referencePpm)
  const calibrated =
    calibration.status === 'calibrated' &&
    cleanAir !== null &&
    reference !== null &&
    referencePpm !== null &&
    reference > cleanAir
  const configuredSlope = Number(calibration.slope ?? referencePpm! / (reference! - cleanAir!))
  const slope = calibrated && Number.isFinite(configuredSlope) && configuredSlope > 0 ? configuredSlope : null
  const estimatedPpm = calibrated && slope !== null ? Math.max(0, Math.round((raw - cleanAir!) * slope)) : null
  const warningPpm = positiveNumberOrNull(thresholds.warningPpm)
  const dangerPpm = positiveNumberOrNull(thresholds.dangerPpm)
  const danger = raw >= dangerAdc || (estimatedPpm !== null && dangerPpm !== null && estimatedPpm >= dangerPpm)
  const warning = raw >= warningAdc || (estimatedPpm !== null && warningPpm !== null && estimatedPpm >= warningPpm)
  return {
    status: raw <= 0 ? 'unknown' : danger ? 'danger' : warning ? 'warning' : 'safe',
    estimatedPpm,
    warningAdc,
    dangerAdc,
  } as const
}

function voltageFor(raw: number, provided: unknown) {
  const voltage = numberOrNull(provided)
  if (voltage !== null && voltage >= 0 && voltage <= 5) return Number(voltage.toFixed(3))
  return Number(((Math.max(0, Math.min(4095, raw)) / 4095) * 3.3).toFixed(3))
}

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return options()
  if (request.method !== 'POST') return fail('POST required', 405)

  const expected = getEnv('INGEST_SHARED_SECRET')
  const supplied = request.headers.get('x-ingest-secret')
  if (!supplied || supplied !== expected) return fail('Invalid ingestion credential.', 401)

  let payload: TelemetryPayload
  try {
    payload = await request.json()
  } catch {
    return fail('Request body must be JSON.')
  }

  if (
    !payload ||
    typeof payload.device_id !== 'string' ||
    typeof payload.sensor_type !== 'string' ||
    !Number.isInteger(payload.raw_adc) ||
    payload.raw_adc < 0 ||
    payload.raw_adc > 4095 ||
    typeof payload.timestamp !== 'string'
  ) {
    return fail('Invalid telemetry payload.')
  }
  if (payload.sensor_type.length > 32 || payload.device_id.length > 64) return fail('Telemetry identifiers are too long.')
  if (!['demo', 'live', undefined].includes(payload.mode)) return fail('Invalid telemetry mode.')
  if (payload.gas_type !== undefined && (typeof payload.gas_type !== 'string' || payload.gas_type.length < 2 || payload.gas_type.length > 48)) {
    return fail('Invalid gas_type.')
  }
  if (payload.message_id !== undefined && (typeof payload.message_id !== 'string' || payload.message_id.length < 1 || payload.message_id.length > 128)) {
    return fail('Invalid message_id.')
  }
  if (payload.temperature !== undefined && payload.temperature !== null && (!Number.isFinite(payload.temperature) || payload.temperature < -60 || payload.temperature > 150)) {
    return fail('Invalid temperature.')
  }
  if (payload.humidity !== undefined && payload.humidity !== null && (!Number.isFinite(payload.humidity) || payload.humidity < 0 || payload.humidity > 100)) {
    return fail('Invalid humidity.')
  }

  const timestamp = new Date(payload.timestamp)
  if (Number.isNaN(timestamp.getTime())) return fail('Invalid telemetry timestamp.')
  if (timestamp.getTime() > Date.now() + 120_000 || timestamp.getTime() < Date.now() - 86_400_000) {
    return fail('Telemetry timestamp outside the accepted clock window.')
  }

  const organizationId = payload.organization_id
  if (!organizationId) return fail('organization_id is required.')

  const sb = adminClient()
  const { data: device, error: deviceError } = await sb
    .from('devices')
    .select('id,organization_id,facility_id,name,device_id,sensor_type,calibration,thresholds')
    .eq('organization_id', organizationId)
    .eq('device_id', payload.device_id)
    .eq('active', true)
    .maybeSingle()
  if (deviceError) return fail(deviceError.message, 500)
  if (!device) return fail('Unknown or inactive device.', 404)
  if (payload.sensor_type !== device.sensor_type) return fail('Telemetry sensor_type does not match the registered device.', 400)

  const source = payload.mode === 'demo' ? 'demo' : 'hardware'
  const dedupeKey = `${organizationId}:${payload.device_id}:${payload.message_id ?? `${payload.timestamp}:${payload.raw_adc}`}`
  const { data: existing } = await sb.from('sensor_readings').select('*').eq('dedupe_key', dedupeKey).maybeSingle()
  if (existing) return json({ accepted: true, duplicate: true, reading: existing })

  const interpreted = classify(
    payload.raw_adc,
    (device.thresholds ?? {}) as Record<string, unknown>,
    (device.calibration ?? {}) as Record<string, unknown>,
  )
  const calibrationStatus = ['uncalibrated', 'calibrated', 'expired'].includes(device.calibration?.status)
    ? device.calibration.status
    : 'uncalibrated'
  const reading = {
    organization_id: organizationId,
    device_id: device.id,
    facility_id: device.facility_id,
    sensor_type: payload.sensor_type,
    raw_adc: payload.raw_adc,
    voltage: voltageFor(payload.raw_adc, payload.voltage),
    estimated_ppm: interpreted.estimatedPpm,
    gas_type: payload.gas_type ?? 'combustible_gas',
    status: interpreted.status,
    temperature: numberOrNull(payload.temperature),
    humidity: numberOrNull(payload.humidity),
    calibration_status: calibrationStatus,
    source,
    timestamp: timestamp.toISOString(),
    received_at: new Date().toISOString(),
    dedupe_key: dedupeKey,
  }

  const { data: stored, error: insertError } = await sb.from('sensor_readings').insert(reading).select('*').single()
  if (insertError) {
    if (insertError.code === '23505') {
      const { data: duplicate } = await sb.from('sensor_readings').select('*').eq('dedupe_key', dedupeKey).maybeSingle()
      if (duplicate) return json({ accepted: true, duplicate: true, reading: duplicate })
    }
    return fail(insertError.message, 500)
  }

  await sb
    .from('devices')
    .update({ last_reading_at: reading.timestamp, last_heartbeat: reading.timestamp, status: 'online', source })
    .eq('id', device.id)

  const alertType = interpreted.status === 'danger' ? 'gas_danger' : interpreted.status === 'warning' ? 'gas_warning' : null
  if (payload.raw_adc <= 0) {
    await raiseAlert(sb, {
      organizationId,
      device,
      type: 'sensor_fault',
      severity: 'warning',
      title: `Sensor fault — ${device.name}`,
      message: 'The device reported a zero ADC value. Inspect the sensing element and ADC wiring. Local safety logic is unaffected.',
      reading: stored,
      threshold: null,
      source,
    })
  } else if (alertType) {
    await raiseAlert(sb, {
      organizationId,
      device,
      type: alertType,
      severity: alertType === 'gas_danger' ? 'critical' : 'warning',
      title: alertType === 'gas_danger' ? `Critical gas alert — ${device.name}` : `Gas warning — ${device.name}`,
      message:
        alertType === 'gas_danger'
          ? `Raw reading ${payload.raw_adc} ADC exceeded the danger threshold of ${interpreted.dangerAdc} ADC. Local alarm logic remains authoritative.`
          : `Raw reading ${payload.raw_adc} ADC exceeded the warning threshold of ${interpreted.warningAdc} ADC. Review the area and device.`,
      reading: stored,
      threshold: alertType === 'gas_danger' ? interpreted.dangerAdc : interpreted.warningAdc,
      source,
    })
  }

  await sb.from('activity_logs').insert({
    organization_id: organizationId,
    category: 'device',
    actor_name: source === 'demo' ? 'Demo simulator' : 'MQTT ingestion',
    message: `${device.name} telemetry received`,
    detail: `${payload.raw_adc} ADC · ${interpreted.status} · ${source}`,
    at: new Date().toISOString(),
    severity: interpreted.status === 'danger' ? 'critical' : interpreted.status === 'warning' ? 'warning' : 'info',
  })

  return json({ accepted: true, duplicate: false, reading: stored }, 201)
})

async function raiseAlert(
  sb: ReturnType<typeof adminClient>,
  input: {
    organizationId: string
    device: { id: string; facility_id: string | null; name: string }
    type: string
    severity: 'warning' | 'critical'
    title: string
    message: string
    reading: Record<string, unknown>
    threshold: number | null
    source: 'demo' | 'hardware'
  },
) {
  const { data: active } = await sb
    .from('alerts')
    .select('id')
    .eq('organization_id', input.organizationId)
    .eq('device_id', input.device.id)
    .eq('type', input.type)
    .neq('status', 'resolved')
    .limit(1)
  if (active && active.length > 0) return

  const { data: alert, error } = await sb
    .from('alerts')
    .insert({
      organization_id: input.organizationId,
      device_id: input.device.id,
      facility_id: input.device.facility_id,
      type: input.type,
      severity: input.severity,
      status: 'new',
      title: input.title,
      message: input.message,
      reading_id: input.reading.id,
      reading_value: input.reading.raw_adc,
      threshold_value: input.threshold,
      source: input.source,
      notes: [],
    })
    .select('*')
    .single()
  if (error?.code === '23505') return
  if (error || !alert) throw new Error(error?.message ?? 'Unable to create alert.')

  if (input.type === 'gas_danger') {
    const { count } = await sb.from('incidents').select('id', { count: 'exact', head: true }).eq('organization_id', input.organizationId)
    const reference = `INC-${new Date().getUTCFullYear()}-${String((count ?? 0) + 1).padStart(4, '0')}`
    await sb.from('incidents').insert({
      organization_id: input.organizationId,
      alert_id: alert.id,
      device_id: input.device.id,
      facility_id: input.device.facility_id,
      reference,
      title: input.title.replace(/^Critical gas alert — /, ''),
      summary: input.message,
      severity: 'critical',
      status: 'open',
      opened_at: new Date().toISOString(),
      timeline: [{
        id: crypto.randomUUID(),
        at: new Date().toISOString(),
        actor: 'Safety engine',
        action: 'Incident opened',
        detail: `Automatic incident created from ${input.type}.`,
      }],
    })
  }

  await sb.from('activity_logs').insert({
    organization_id: input.organizationId,
    category: 'alert',
    actor_name: 'Safety engine',
    message: input.title,
    detail: input.message,
    severity: input.severity === 'critical' ? 'critical' : 'warning',
  })
  try {
    await dispatchNotifications(sb, {
      organizationId: input.organizationId,
      category: input.type === 'gas_danger' ? 'gas_danger' : input.type === 'gas_warning' ? 'gas_warning' : 'system',
      title: input.title,
      body: input.message,
      link: '/app/alerts',
      severity: input.severity,
    })
  } catch {
    // Alert persistence remains authoritative if a notification provider fails.
  }
}
