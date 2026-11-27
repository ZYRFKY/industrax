import { COMMAND_DEFINITIONS } from '@/lib/constants'
import type { CommandName, Role } from '@/lib/types'

export const commandDefinitions = COMMAND_DEFINITIONS

export function canIssueCommand(role: Role | null | undefined, command: CommandName): boolean {
  if (!role) return false
  const def = COMMAND_DEFINITIONS[command]
  return def ? def.allowedRoles.includes(role) : false
}

export function isSafetyCriticalCommand(command: string): boolean {
  return /SHUTDOWN|ESTOP|EMERGENCY|VENTILATION|ALARM|FIRE/i.test(command)
}
