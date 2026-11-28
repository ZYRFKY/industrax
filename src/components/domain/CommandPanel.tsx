import { useMemo, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import {
  AlertTriangle,
  ChevronDown,
  ChevronRight,
  Clock3,
  Info,
  Lock,
  Send,
  ShieldAlert,
  Terminal,
} from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { CommandStatusBadge, StatusDot } from './StatusBadge'
import { EmptyState } from './EmptyState'
import { ConfirmDialog } from './ConfirmDialog'
import { useCommandLogs, useCommands, usePermissions } from '@/hooks/useWorkspace'
import { useAuth } from '@/providers/AuthProvider'
import { useToast } from '@/providers/ToastProvider'
import { useLanguage } from '@/providers/LanguageProvider'
import { iotService } from '@/iot'
import { COMMAND_DEFINITIONS } from '@/lib/constants'
import { canIssueCommand } from '@/lib/commands'
import { fmtDateTime, fmtRelative } from '@/lib/format'
import type { CommandName, Device, OrganizationSettings } from '@/lib/types'
import { cn } from '@/lib/utils'

const COMMAND_ORDER: CommandName[] = [
  'SET_AUX_FAN_STATE',
  'SET_STATUS_LED_STATE',
  'REQUEST_SELF_TEST',
  'SET_SAMPLE_INTERVAL',
  'REBOOT_DEVICE',
]

export function CommandPanel({
  device,
  settings,
}: {
  device: Device
  settings: OrganizationSettings
}) {
  const { profile } = useAuth()
  const { can } = usePermissions()
  const { toast } = useToast()
  const { t } = useLanguage()
  const queryClient = useQueryClient()
  const { data: commands = [], isLoading } = useCommands(device.id)

  const available = useMemo(
    () => COMMAND_ORDER.filter((name) => canIssueCommand(profile?.role, name)),
    [profile?.role],
  )

  const [commandName, setCommandName] = useState<CommandName>(available[0] ?? 'REQUEST_SELF_TEST')
  const [value, setValue] = useState(COMMAND_DEFINITIONS[available[0] ?? 'REQUEST_SELF_TEST'].values[0])
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [expanded, setExpanded] = useState<string | null>(null)

  const definition = COMMAND_DEFINITIONS[commandName]
  const offline = device.status === 'offline'
  const allowed = can('device.command') && !offline

  const mutation = useMutation({
    mutationFn: async () => {
      if (!profile?.organizationId) throw new Error('No organization in session.')
      return iotService.sendCommand({
        organizationId: profile.organizationId,
        device,
        command: commandName,
        value,
        actor: profile,
        role: profile.role,
        settings,
      })
    },
    onSuccess: (command) => {
      toast({
         title: t('Command queued'),
         description:
           command.status === 'failed'
             ? command.failureReason ?? t('The command could not be published.')
             : t('Awaiting device acknowledgment. It is not marked executed until the device confirms.'),
        variant: command.status === 'failed' ? 'danger' : 'success',
      })
      void queryClient.invalidateQueries({ queryKey: ['commands'] })
      void queryClient.invalidateQueries({ queryKey: ['command-logs'] })
      void queryClient.invalidateQueries({ queryKey: ['activity'] })
      void queryClient.invalidateQueries({ queryKey: ['devices'] })
      setConfirmOpen(false)
    },
    onError: (error) =>
      toast({
         title: t('Command rejected'),
         description: error instanceof Error ? t(error.message) : t('Unexpected error.'),
        variant: 'danger',
      }),
  })

  const submit = () => {
    if (definition.requiresConfirmation) {
      setConfirmOpen(true)
      return
    }
    mutation.mutate()
  }

  const changeCommand = (next: CommandName) => {
    setCommandName(next)
    setValue(COMMAND_DEFINITIONS[next].values[0])
  }

  if (available.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Remote operations</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-start gap-2 rounded border border-border bg-surface-deep/40 p-3">
            <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-ink-faint" />
            <p className="text-[11px] leading-relaxed text-ink-muted">
               {t('Your role does not include command authorization. Approved commands are limited to non-safety auxiliary equipment.')}
            </p>
          </div>
        </CardContent>
      </Card>
    )
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <div className="flex items-start justify-between gap-3">
            <div>
              <CardTitle>Remote operations</CardTitle>
              <p className="mt-1 text-2xs text-ink-faint">
                 {t('Approved non-safety actuators and diagnostics. Every command is audited.')}
              </p>
            </div>
            <Badge variant="outline">
               <ShieldAlert className="h-3 w-3" /> {t('Non-safety only')}
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-start gap-2 rounded border border-danger/20 bg-danger/[0.05] p-3">
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-danger" />
            <p className="text-[10px] leading-relaxed text-ink-muted">
               {t('Emergency shutdown, fire suppression, safety ventilation and alarm silencing are blocked by policy and must remain on independent hardware. A command is never shown as executed before a device acknowledgment.')}
            </p>
          </div>

          {offline ? (
            <div className="flex items-start gap-2 rounded border border-warn/25 bg-warn/[0.06] p-3">
              <Clock3 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-warn" />
              <p className="text-[10px] leading-relaxed text-ink-muted">
                 {t('Device is offline. Commands will be published but will time out without a device acknowledgment.')}
              </p>
            </div>
          ) : null}

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <Label htmlFor="command">Command</Label>
              <Select value={commandName} onValueChange={(next) => changeCommand(next as CommandName)}>
                <SelectTrigger id="command" className="mt-1.5">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {available.map((name) => (
                    <SelectItem key={name} value={name}>
                       {t(COMMAND_DEFINITIONS[name].label)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label htmlFor="command-value">Value</Label>
              <Select value={value} onValueChange={setValue}>
                <SelectTrigger id="command-value" className="mt-1.5">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {definition.values.map((entry) => (
                    <SelectItem key={entry} value={entry}>
                       {t(entry)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="rounded border border-border bg-surface-deep/40 p-3">
            <div className="flex items-center gap-2">
             <Badge variant="muted">{t(definition.safetyClass.replace('_', ' '))}</Badge>
             {definition.requiresConfirmation ? <Badge variant="warning">Confirmation required</Badge> : null}
            </div>
             <p className="mt-2 text-[11px] leading-relaxed text-ink-muted">{t(definition.description)}</p>
            <p className="mt-2 font-mono text-[9px] text-ink-faint">
              topic: industrax/{profile?.organizationId}/device/{device.deviceId}/commands
            </p>
          </div>

          <Button onClick={submit} disabled={!allowed || mutation.isPending} className="w-full">
            <Send />
             {mutation.isPending ? t('Publishing…') : t('Publish command')}
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex-row items-center justify-between">
          <div>
            <CardTitle>Command history</CardTitle>
           <p className="mt-1 text-2xs text-ink-faint">{t('Pending → sent → acknowledged → executed')}</p>
          </div>
          <Terminal className="h-3.5 w-3.5 text-ink-faint" />
        </CardHeader>
        <CardContent className="px-0 pb-0 pt-0">
          {isLoading ? (
             <p className="px-4 py-8 text-center text-xs text-ink-faint">{t('Loading commands…')}</p>
          ) : commands.length === 0 ? (
            <EmptyState
              compact
              icon={Terminal}
              title="No commands issued"
              description="Approved auxiliary actions appear here with their full acknowledgment lifecycle."
            />
          ) : (
            <div>
              {commands.slice(0, 12).map((command) => {
                const isOpen = expanded === command.id
                return (
                  <div key={command.id} className="border-b border-border/60 last:border-0">
                    <button
                      type="button"
                      onClick={() => setExpanded(isOpen ? null : command.id)}
                      className="flex w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-white/[0.025]"
                    >
                      {isOpen ? (
                        <ChevronDown className="mt-0.5 h-3.5 w-3.5 shrink-0 text-ink-faint" />
                      ) : (
                        <ChevronRight className="mt-0.5 h-3.5 w-3.5 shrink-0 text-ink-faint" />
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-medium text-ink">
                             {t(COMMAND_DEFINITIONS[command.command]?.label ?? command.command)}
                          </span>
                          <Badge variant="muted" className="font-mono normal-case tracking-normal">
                            {command.value}
                          </Badge>
                          <CommandStatusBadge status={command.status} />
                        </div>
                        <p className="mt-1 text-[10px] text-ink-faint">
                           {command.requestedByName} · {t(fmtRelative(command.timestamp))}
                        </p>
                      </div>
                      <span className="hidden shrink-0 font-mono text-[9px] text-ink-faint sm:block">
                        {command.id.slice(-8)}
                      </span>
                    </button>
                    {isOpen ? <CommandLogList commandId={command.id} /> : null}
                  </div>
                )
              })}
            </div>
          )}
        </CardContent>
      </Card>

      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
         title={t('Confirm {{command}}', { command: t(definition.label).toLowerCase() })}
         description={`${t(definition.description)} ${t('This will publish “{{value}}” to {{device}}. Execution is only confirmed after the device acknowledges.', { value, device: device.deviceId })}`}
         confirmLabel={t('Publish command')}
        tone={definition.safetyClass === 'maintenance' ? 'warning' : 'default'}
        pending={mutation.isPending}
        onConfirm={() => mutation.mutate()}
      >
        <div className="flex items-start gap-2 rounded border border-border bg-surface-deep/40 p-3">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent" />
          <p className="text-[10px] leading-relaxed text-ink-faint">
             {t('Local safety logic continues to run independently. This command does not disable alarms, interlocks or emergency ventilation.')}
          </p>
        </div>
      </ConfirmDialog>
    </div>
  )
}

function CommandLogList({ commandId }: { commandId: string }) {
  const { data: logs = [], isLoading } = useCommandLogs(commandId)
  const { t } = useLanguage()
  return (
    <div className="border-t border-border/60 bg-surface-deep/40 px-4 py-3 pl-10">
      {isLoading ? (
         <p className="text-[10px] text-ink-faint">{t('Loading lifecycle…')}</p>
      ) : logs.length === 0 ? (
         <p className="text-[10px] text-ink-faint">{t('No lifecycle events recorded yet.')}</p>
      ) : (
        <ol className="space-y-2">
          {logs.map((log) => (
            <li key={log.id} className="flex items-start gap-2.5">
              <StatusDot
                tone={log.level === 'error' ? 'danger' : log.level === 'warn' ? 'warning' : 'accent'}
                className="mt-1"
              />
              <div className="min-w-0">
                <p className={cn('text-[10px] leading-relaxed', log.level === 'error' ? 'text-danger' : 'text-ink-muted')}>
                   {t(log.message)}
                </p>
                <p className="text-[9px] text-ink-faint">
                   {t(log.actor)} · {fmtDateTime(log.at)}
                </p>
              </div>
            </li>
          ))}
        </ol>
      )}
    </div>
  )
}
