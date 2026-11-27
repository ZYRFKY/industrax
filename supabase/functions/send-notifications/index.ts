import { json, options } from '../_shared/cors.ts'
import { dispatchNotifications, type NotificationCategory, type NotificationSeverity } from '../_shared/notifications.ts'
import { adminClient, hasInternalSecret } from '../_shared/supabase.ts'

type NotificationRequest = {
  organization_id?: string
  user_id?: string | null
  category?: NotificationCategory
  title?: string
  body?: string
  link?: string | null
  severity?: NotificationSeverity
}

function fail(message: string, status = 400) {
  return json({ error: message }, status)
}

const categories = new Set<NotificationCategory>([
  'gas_warning',
  'gas_danger',
  'device_offline',
  'device_recovered',
  'command',
  'system',
])
const severities = new Set<NotificationSeverity>(['info', 'warning', 'critical'])

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return options()
  if (request.method !== 'POST') return fail('POST required.', 405)
  if (!hasInternalSecret(request, 'NOTIFICATION_INTERNAL_SECRET')) return fail('Invalid notification credential.', 401)

  let input: NotificationRequest
  try {
    input = await request.json()
  } catch {
    return fail('Request body must be JSON.')
  }

  const organizationId = typeof input?.organization_id === 'string' ? input.organization_id.trim() : ''
  const category = input?.category
  const title = typeof input?.title === 'string' ? input.title.trim() : ''
  const body = typeof input?.body === 'string' ? input.body.trim() : ''
  const severity = input?.severity
  if (!organizationId || !category || !categories.has(category) || !title || !body || !severity || !severities.has(severity)) {
    return fail('organization_id, category, title, body, and a valid severity are required.')
  }
  if (title.length > 240 || body.length > 4000) return fail('Notification title or body is too long.')

  try {
    const result = await dispatchNotifications(adminClient(), {
      organizationId,
      userId: input.user_id ?? null,
      category,
      title,
      body,
      link: input.link ?? null,
      severity,
    })
    return json({ accepted: true, ...result })
  } catch (error) {
    return fail(error instanceof Error ? error.message : 'Unable to dispatch notification.', 500)
  }
})
