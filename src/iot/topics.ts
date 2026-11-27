export const TOPIC_ROOT = 'industrax'

export type DeviceTopicKind = 'telemetry' | 'heartbeat' | 'commands' | 'ack' | 'status'

export function deviceTopic(
  organizationId: string,
  hardwareDeviceId: string,
  kind: DeviceTopicKind,
): string {
  return `${TOPIC_ROOT}/${organizationId}/${hardwareDeviceId}/${kind}`
}

export function allDevicesTopic(kind: DeviceTopicKind): string {
  return `${TOPIC_ROOT}/+/+/${kind}`
}

export function parseDeviceTopic(
  topic: string,
): { organizationId: string; hardwareDeviceId: string; kind: DeviceTopicKind } | null {
  const parts = topic.split('/')
  if (parts.length !== 4 || parts[0] !== TOPIC_ROOT) return null
  const [, organizationId, hardwareDeviceId, kind] = parts
  if (!['telemetry', 'heartbeat', 'commands', 'ack', 'status'].includes(kind)) return null
  return { organizationId, hardwareDeviceId, kind: kind as DeviceTopicKind }
}
