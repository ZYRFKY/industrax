import type { SupabaseClient } from 'https://esm.sh/@supabase/supabase-js@2'
import { optionalEnv } from './supabase.ts'

export type NotificationCategory =
  | 'gas_warning'
  | 'gas_danger'
  | 'device_offline'
  | 'device_recovered'
  | 'command'
  | 'system'

export type NotificationSeverity = 'info' | 'warning' | 'critical'

export type NotificationInput = {
  organizationId: string
  category: NotificationCategory
  title: string
  body: string
  link?: string | null
  severity: NotificationSeverity
  userId?: string | null
}

const defaultCategories: Record<NotificationCategory, boolean> = {
  gas_warning: true,
  gas_danger: true,
  device_offline: true,
  device_recovered: true,
  command: true,
  system: false,
}

function minutes(value: string | null | undefined): number | null {
  if (!value) return null
  const match = value.match(/^(\d{1,2}):(\d{2})/)
  if (!match) return null
  const hour = Number(match[1])
  const minute = Number(match[2])
  if (hour > 23 || minute > 59) return null
  return hour * 60 + minute
}

function quietHoursActive(
  enabled: boolean | undefined,
  start: string | null | undefined,
  end: string | null | undefined,
  now = new Date(),
): boolean {
  if (!enabled) return false
  const from = minutes(start)
  const to = minutes(end)
  if (from === null || to === null || from === to) return false
  const current = now.getHours() * 60 + now.getMinutes()
  return from < to ? current >= from && current < to : current >= from || current < to
}

function escapeHtml(value: string): string {
  return value.replace(
    /[&<>"']/g,
    (character) =>
      ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#039;',
      })[character] ?? character,
  )
}

async function sendEmail(to: string, input: NotificationInput): Promise<boolean> {
  const apiKey = optionalEnv('RESEND_API_KEY')
  const from = optionalEnv('NOTIFICATION_FROM_EMAIL')
  if (!apiKey || !from) return false

  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from,
        to: [to],
        subject: `[INDUSTRAX] ${input.title}`,
        text: input.body,
        html: `<h2>${escapeHtml(input.title)}</h2><p>${escapeHtml(input.body)}</p>`,
      }),
    })
    return response.ok
  } catch {
    return false
  }
}

/**
 * Creates in-app notifications according to each member's preferences and
 * optionally sends email notifications. Email delivery is best-effort and
 * never blocks telemetry or command workflows.
 */
export async function dispatchNotifications(
  client: SupabaseClient,
  input: NotificationInput,
): Promise<{ inApp: number; email: number }> {
  const memberQuery = client
    .from('organization_members')
    .select('user_id')
    .eq('organization_id', input.organizationId)
    .eq('status', 'active')
    .not('user_id', 'is', null)

  const { data: memberRows, error: memberError } = input.userId
    ? await memberQuery.eq('user_id', input.userId)
    : await memberQuery
  if (memberError) throw new Error(memberError.message)

  const userIds = [...new Set((memberRows ?? []).map((row: { user_id: string | null }) => row.user_id).filter(Boolean))] as string[]
  if (userIds.length === 0) {
    if (input.userId) return { inApp: 0, email: 0 }
    const { error } = await client.from('notifications').insert({
      organization_id: input.organizationId,
      user_id: null,
      category: input.category,
      title: input.title,
      body: input.body,
      link: input.link ?? null,
      read: false,
      severity: input.severity,
    })
    if (error) throw new Error(error.message)
    return { inApp: 1, email: 0 }
  }

  const [{ data: profiles, error: profileError }, { data: preferences, error: preferencesError }] =
    await Promise.all([
      client.from('profiles').select('id,email').in('id', userIds),
      client.from('notification_preferences').select('*').eq('organization_id', input.organizationId).in('user_id', userIds),
    ])
  if (profileError) throw new Error(profileError.message)
  if (preferencesError) throw new Error(preferencesError.message)

  const preferenceByUser = new Map<string, Record<string, unknown>>(
    (preferences ?? []).map((row: { user_id: string; [key: string]: unknown }) => [row.user_id, row]),
  )
  const emailByUser = new Map<string, string>(
    (profiles ?? [])
      .filter((row: { id: string; email: string | null }) => Boolean(row.email))
      .map((row: { id: string; email: string }) => [row.id, row.email]),
  )
  const rows: Array<Record<string, unknown>> = []
  const emailTargets: string[] = []

  for (const userId of userIds) {
    const prefs = preferenceByUser.get(userId)
    const categories = (prefs?.categories ?? {}) as Record<string, boolean>
    const categoryEnabled = categories[input.category] ?? defaultCategories[input.category]
    const quiet = quietHoursActive(
      Boolean(prefs?.quiet_hours_enabled),
      typeof prefs?.quiet_hours_start === 'string' ? prefs.quiet_hours_start : null,
      typeof prefs?.quiet_hours_end === 'string' ? prefs.quiet_hours_end : null,
    )

    if (Boolean(prefs?.in_app ?? true) && categoryEnabled) {
      rows.push({
        organization_id: input.organizationId,
        user_id: userId,
        category: input.category,
        title: input.title,
        body: input.body,
        link: input.link ?? null,
        read: false,
        severity: input.severity,
      })
    }
    if (Boolean(prefs?.email ?? true) && categoryEnabled && !quiet) {
      const email = emailByUser.get(userId)
      if (email) emailTargets.push(email)
    }
  }

  if (rows.length > 0) {
    const { error } = await client.from('notifications').insert(rows)
    if (error) throw new Error(error.message)
  }

  const emailResults = await Promise.all(emailTargets.map((email) => sendEmail(email, input)))
  return { inApp: rows.length, email: emailResults.filter(Boolean).length }
}
