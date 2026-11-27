import { repository } from '@/iot'
import type { ActivityLog, Profile } from '@/lib/types'
import { uid } from '@/lib/utils'

/**
 * Writes an audit entry for an explicit user action. Operational mutations
 * performed by the safety engine log their own entries.
 */
export async function recordActivity(input: {
  organizationId: string
  actor: Profile
  category: ActivityLog['category']
  message: string
  detail?: string
  severity?: ActivityLog['severity']
}): Promise<void> {
  try {
    await repository.logActivity({
      id: uid('act'),
      organizationId: input.organizationId,
      category: input.category,
      actorId: input.actor.id,
      actorName: input.actor.fullName,
      message: input.message,
      detail: input.detail ?? '',
      at: new Date().toISOString(),
      severity: input.severity ?? 'info',
    })
  } catch (error) {
    console.warn('[INDUSTRAX] Unable to write activity entry', error)
  }
}
