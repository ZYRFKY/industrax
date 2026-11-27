import { timingSafeEqual } from 'node:crypto'
import http, { type IncomingMessage, type ServerResponse } from 'node:http'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import mqtt, { type IClientOptions, type MqttClient } from 'mqtt'

type TopicRoute = {
  organizationId: string
  deviceId: string
  kind: 'telemetry' | 'heartbeat' | 'commands' | 'ack' | 'status'
}

type CommandEnvelope = {
  command_id?: string
  organization_id?: string
  device_id?: string
  topic?: string
  command?: string
  value?: string
  requested_by?: string
  requested_by_name?: string
  timestamp?: string
  timeout_at?: string
  non_safety?: boolean
}

const approvedCommands: Record<string, string[]> = {
  SET_AUX_FAN_STATE: ['ON', 'OFF'],
  SET_STATUS_LED_STATE: ['ON', 'OFF'],
  REQUEST_SELF_TEST: ['RUN'],
  SET_SAMPLE_INTERVAL: ['5', '10', '30', '60'],
  REBOOT_DEVICE: ['CONFIRM'],
}

const env = process.env
const required = (name: string): string => {
  const value = env[name]?.trim()
  if (!value) throw new Error(`Missing required bridge environment variable: ${name}`)
  return value
}
const optional = (name: string, fallback = ''): string => env[name]?.trim() || fallback

const config = {
  supabaseUrl: required('SUPABASE_URL'),
  serviceRoleKey: required('SUPABASE_SERVICE_ROLE_KEY'),
  ingestSecret: required('INGEST_SHARED_SECRET'),
  bridgeSecret: required('BRIDGE_SHARED_SECRET'),
  mqttUrl: required('MQTT_URL'),
  mqttUsername: optional('MQTT_USERNAME'),
  mqttPassword: optional('MQTT_PASSWORD'),
  mqttClientId: optional('MQTT_CLIENT_ID', `industrax-bridge-${process.pid}`),
  topicRoot: optional('MQTT_TOPIC_ROOT', 'industrax').replace(/^\/+|\/+$/g, ''),
  httpPort: Number(optional('BRIDGE_HTTP_PORT', '8787')),
  httpHost: optional('BRIDGE_HTTP_HOST', '127.0.0.1'),
  tlsRejectUnauthorized: optional('MQTT_TLS_REJECT_UNAUTHORIZED', 'true') !== 'false',
}

if (!Number.isInteger(config.httpPort) || config.httpPort < 1 || config.httpPort > 65_535) {
  throw new Error('BRIDGE_HTTP_PORT must be a valid TCP port.')
}

const supabase = createClient(config.supabaseUrl, config.serviceRoleKey, {
  auth: { autoRefreshToken: false, persistSession: false },
})

function log(message: string, detail?: unknown): void {
  if (detail === undefined) {
    console.log(`[industrax-bridge] ${message}`)
  } else {
    console.log(`[industrax-bridge] ${message}`, detail)
  }
}

function routeFor(topic: string): TopicRoute | null {
  const parts = topic.split('/')
  if (parts.length !== 4 || parts[0] !== config.topicRoot) return null
  const [, organizationId, deviceId, kind] = parts
  if (!organizationId || !deviceId || !['telemetry', 'heartbeat', 'commands', 'ack', 'status'].includes(kind)) return null
  return { organizationId, deviceId, kind: kind as TopicRoute['kind'] }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function secretMatches(received: string | undefined): boolean {
  if (!received) return false
  const expected = Buffer.from(config.bridgeSecret)
  const actual = Buffer.from(received)
  return expected.length === actual.length && timingSafeEqual(expected, actual)
}

async function postFunction(name: string, payload: Record<string, unknown>): Promise<void> {
  const response = await fetch(`${config.supabaseUrl}/functions/v1/${name}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-ingest-secret': config.ingestSecret,
      apikey: config.serviceRoleKey,
      Authorization: `Bearer ${config.serviceRoleKey}`,
    },
    body: JSON.stringify(payload),
  })
  if (!response.ok) {
    const detail = (await response.text()).slice(0, 500)
    throw new Error(`${name} returned ${response.status}: ${detail}`)
  }
}

function publish(client: MqttClient, topic: string, payload: Record<string, unknown>): Promise<void> {
  return new Promise((resolve, reject) => {
    client.publish(topic, JSON.stringify(payload), { qos: 1, retain: false }, (error) => {
      if (error) reject(error)
      else resolve()
    })
  })
}

const publishedCommands = new Map<string, ReturnType<typeof setTimeout>>()

async function markCommandSent(
  sb: SupabaseClient,
  commandId: string,
  organizationId: string,
): Promise<void> {
  const now = new Date().toISOString()
  const { error } = await sb
    .from('device_commands')
    .update({ status: 'sent', sent_at: now })
    .eq('id', commandId)
    .eq('organization_id', organizationId)
    .eq('status', 'pending')
  if (error) throw new Error(`Unable to mark command sent: ${error.message}`)
  await sb.from('device_command_logs').insert({
    organization_id: organizationId,
    command_id: commandId,
    level: 'info',
    message: 'Published to MQTT broker. Awaiting device acknowledgment.',
    actor: 'MQTT bridge',
  })
}

async function publishCommand(client: MqttClient, envelope: CommandEnvelope): Promise<void> {
  if (
    !envelope.command_id ||
    !envelope.organization_id ||
    !envelope.device_id ||
    !envelope.topic ||
    !envelope.command ||
    !envelope.value ||
    envelope.non_safety !== true
  ) {
    throw new Error('Invalid command envelope.')
  }
  if (!approvedCommands[envelope.command]?.includes(envelope.value)) {
    throw new Error('Command is not approved by the bridge policy.')
  }
  if (/shutdown|estop|emergency|ventilation|alarm|fire/i.test(envelope.command)) {
    throw new Error('Safety-critical command rejected by the bridge policy.')
  }
  if (envelope.timeout_at && Date.parse(envelope.timeout_at) <= Date.now()) {
    throw new Error('Command expired before MQTT dispatch.')
  }
  const route = routeFor(envelope.topic)
  if (
    !route ||
    route.kind !== 'commands' ||
    route.organizationId !== envelope.organization_id ||
    route.deviceId !== envelope.device_id
  ) {
    throw new Error('Command topic does not match its organization and device.')
  }
  if (publishedCommands.has(envelope.command_id)) return

  const expiry = setTimeout(
    () => publishedCommands.delete(envelope.command_id!),
    10 * 60_000,
  )
  publishedCommands.set(envelope.command_id, expiry)
  try {
    await publish(client, envelope.topic, {
      command_id: envelope.command_id,
      device_id: envelope.device_id,
      command: envelope.command,
      value: envelope.value,
      requested_by: envelope.requested_by,
      timestamp: envelope.timestamp ?? new Date().toISOString(),
      timeout_at: envelope.timeout_at,
      non_safety: true,
    })
  } catch (error) {
    clearTimeout(expiry)
    publishedCommands.delete(envelope.command_id)
    throw error
  }
  try {
    await markCommandSent(supabase, envelope.command_id, envelope.organization_id)
  } catch (error) {
    // The MQTT packet is already published. Keep the command id in the
    // in-memory dedupe map so a delayed Realtime event cannot publish twice.
    log(`command ${envelope.command_id} published but status update failed`, error)
  }
  log(`published command ${envelope.command_id}`, envelope.topic)
}

async function commandFromRealtime(row: Record<string, unknown>): Promise<CommandEnvelope | null> {
  if (row.status !== 'pending' || typeof row.id !== 'string' || typeof row.organization_id !== 'string') return null
  if (typeof row.device_id !== 'string') return null
  const { data: device, error } = await supabase
    .from('devices')
    .select('device_id')
    .eq('id', row.device_id)
    .eq('organization_id', row.organization_id)
    .maybeSingle()
  if (error) throw new Error(`Unable to load command device: ${error.message}`)
  if (!device) return null
  return {
    command_id: row.id,
    organization_id: row.organization_id,
    device_id: device.device_id,
    topic: typeof row.mqtt_topic === 'string' ? row.mqtt_topic : `${config.topicRoot}/${row.organization_id}/${device.device_id}/commands`,
    command: typeof row.command === 'string' ? row.command : undefined,
    value: typeof row.value === 'string' ? row.value : undefined,
    requested_by: typeof row.requested_by === 'string' ? row.requested_by : undefined,
    requested_by_name: typeof row.requested_by_name === 'string' ? row.requested_by_name : undefined,
    timestamp: typeof row.created_at === 'string' ? row.created_at : undefined,
    timeout_at: typeof row.timeout_at === 'string' ? row.timeout_at : undefined,
    non_safety: true,
  }
}

async function handleMqttMessage(topic: string, message: Buffer): Promise<void> {
  const route = routeFor(topic)
  if (!route || route.kind === 'commands' || route.kind === 'status') return

  let parsed: unknown
  try {
    parsed = JSON.parse(message.toString('utf8'))
  } catch {
    log(`discarded non-JSON MQTT payload on ${topic}`)
    return
  }
  if (!isRecord(parsed)) {
    log(`discarded non-object MQTT payload on ${topic}`)
    return
  }

  if (route.kind === 'telemetry') {
    await postFunction('ingest-telemetry', {
      ...parsed,
      organization_id: route.organizationId,
      device_id: route.deviceId,
      mode: 'live',
    })
  } else if (route.kind === 'heartbeat') {
    await postFunction('ingest-heartbeat', {
      ...parsed,
      organization_id: route.organizationId,
      device_id: route.deviceId,
      mode: 'live',
    })
  } else if (route.kind === 'ack') {
    await postFunction('process-command-ack', {
      ...parsed,
      organization_id: route.organizationId,
      device_id: route.deviceId,
    })
  }
}

function readJson(request: IncomingMessage): Promise<Record<string, unknown>> {
  return new Promise((resolve, reject) => {
    let size = 0
    let body = ''
    request.setEncoding('utf8')
    request.on('data', (chunk: string) => {
      size += Buffer.byteLength(chunk)
      if (size > 64 * 1024) {
        reject(new Error('Request body too large.'))
        request.destroy()
        return
      }
      body += chunk
    })
    request.on('end', () => {
      try {
        const value: unknown = JSON.parse(body || '{}')
        if (!isRecord(value)) throw new Error('JSON object required.')
        resolve(value)
      } catch (error) {
        reject(error)
      }
    })
    request.on('error', reject)
  })
}

function respond(response: ServerResponse, status: number, body: Record<string, unknown>): void {
  response.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' })
  response.end(JSON.stringify(body))
}

let mqttClient: MqttClient

const server = http.createServer(async (request, response) => {
  if (request.method === 'GET' && request.url === '/health') {
    respond(response, 200, {
      ok: true,
      mqttConnected: mqttClient?.connected ?? false,
      timestamp: new Date().toISOString(),
    })
    return
  }
  if (request.method !== 'POST' || request.url !== '/command') {
    respond(response, 404, { error: 'Not found.' })
    return
  }
  if (!secretMatches(request.headers['x-bridge-secret']?.toString())) {
    respond(response, 401, { error: 'Invalid bridge credential.' })
    return
  }
  try {
    const payload = await readJson(request)
    await publishCommand(mqttClient, payload as CommandEnvelope)
    respond(response, 202, { accepted: true, status: 'sent' })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Command dispatch failed.'
    log(message)
    respond(response, 502, { accepted: false, error: message })
  }
})

const mqttOptions: IClientOptions = {
  clientId: config.mqttClientId,
  clean: true,
  reconnectPeriod: 5_000,
  connectTimeout: 10_000,
  rejectUnauthorized: config.tlsRejectUnauthorized,
}
if (config.mqttUsername) mqttOptions.username = config.mqttUsername
if (config.mqttPassword) mqttOptions.password = config.mqttPassword

mqttClient = mqtt.connect(config.mqttUrl, mqttOptions)
mqttClient.on('connect', () => {
  const subscriptions = [
    `${config.topicRoot}/+/+/telemetry`,
    `${config.topicRoot}/+/+/heartbeat`,
    `${config.topicRoot}/+/+/ack`,
  ]
  mqttClient.subscribe(subscriptions, { qos: 1 }, (error) => {
    if (error) log('MQTT subscription failed', error)
    else log(`connected to MQTT broker; subscribed to ${subscriptions.join(', ')}`)
  })
})
mqttClient.on('reconnect', () => log('MQTT reconnecting'))
mqttClient.on('close', () => log('MQTT connection closed'))
mqttClient.on('error', (error) => log('MQTT error', error.message))
mqttClient.on('message', (topic, message) => {
  void handleMqttMessage(topic, message).catch((error) => log(`message processing failed for ${topic}`, error))
})

supabase
  .channel('industrax-command-dispatch')
  .on(
    'postgres_changes',
    { event: 'INSERT', schema: 'public', table: 'device_commands' },
    (payload) => {
      void commandFromRealtime(payload.new as Record<string, unknown>)
        .then((command) => (command ? publishCommand(mqttClient, command) : undefined))
        .catch((error) => log('Realtime command dispatch failed', error))
    },
  )
  .subscribe((status) => log(`Supabase Realtime status: ${status}`))

server.listen(config.httpPort, config.httpHost, () => {
  log(`HTTP command endpoint listening on ${config.httpHost}:${config.httpPort}`)
})

async function shutdown(signal: string): Promise<void> {
  log(`received ${signal}; shutting down`)
  for (const timer of publishedCommands.values()) clearTimeout(timer)
  await new Promise<void>((resolve) => mqttClient.end(false, {}, () => resolve()))
  await new Promise<void>((resolve) => server.close(() => resolve()))
  process.exit(0)
}

process.on('SIGINT', () => void shutdown('SIGINT'))
process.on('SIGTERM', () => void shutdown('SIGTERM'))
