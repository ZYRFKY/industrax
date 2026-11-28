import type { ReactNode } from 'react'
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  CircleSlash,
  Clock3,
  Cpu,
  FlaskConical,
  ShieldAlert,
  WifiOff,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'
import type {
  AlertSeverity,
  AlertStatus,
  CalibrationStatus,
  Condition,
  DeviceStatus,
  ReadingSource,
  SystemMode,
} from '@/lib/types'
import { COMMAND_STATUS_LABEL } from '@/lib/constants'
import { useLanguage } from '@/providers/LanguageProvider'

export function StatusDot({
  tone,
  pulse = false,
  className,
}: {
  tone: 'safe' | 'warning' | 'danger' | 'muted' | 'accent'
  pulse?: boolean
  className?: string
}) {
  const colors = {
    safe: 'bg-safe',
    warning: 'bg-warn',
    danger: 'bg-danger',
    muted: 'bg-ink-faint',
    accent: 'bg-accent',
  }
  return (
    <span className={cn('relative inline-flex h-2 w-2 shrink-0 rounded-full', colors[tone], className)}>
      {pulse ? (
        <span className={cn('absolute inset-0 animate-ping rounded-full opacity-60', colors[tone])} />
      ) : null}
    </span>
  )
}

const CONDITION_CONFIG: Record<Condition, { label: string; variant: 'safe' | 'warning' | 'danger' | 'muted'; icon: typeof CheckCircle2 }> = {
  safe: { label: 'Safe', variant: 'safe', icon: CheckCircle2 },
  warning: { label: 'Warning', variant: 'warning', icon: AlertTriangle },
  danger: { label: 'Danger', variant: 'danger', icon: ShieldAlert },
  unknown: { label: 'No data', variant: 'muted', icon: CircleSlash },
}

export function ConditionBadge({ condition, className }: { condition: Condition; className?: string }) {
  const config = CONDITION_CONFIG[condition] ?? CONDITION_CONFIG.unknown
  const Icon = config.icon
  const { t } = useLanguage()
  return (
    <Badge variant={config.variant} className={className}>
      <Icon className="h-3 w-3" />
      {t(config.label)}
    </Badge>
  )
}

export function ConditionLabel({ condition }: { condition: Condition }) {
  const config = CONDITION_CONFIG[condition] ?? CONDITION_CONFIG.unknown
  const { t } = useLanguage()
  return (
    <span
      className={cn(
        'inline-flex items-center gap-2 font-mono text-sm font-semibold uppercase tracking-wider',
        condition === 'safe' && 'text-safe',
        condition === 'warning' && 'text-warn',
        condition === 'danger' && 'text-danger',
        condition === 'unknown' && 'text-ink-muted',
      )}
    >
      <StatusDot
        tone={condition === 'unknown' ? 'muted' : condition === 'safe' ? 'safe' : condition}
        pulse={condition === 'danger'}
      />
      {t(config.label)}
    </span>
  )
}

const DEVICE_STATUS: Record<DeviceStatus, { label: string; variant: 'safe' | 'warning' | 'muted'; icon: typeof Activity }> = {
  online: { label: 'Online', variant: 'safe', icon: Activity },
  degraded: { label: 'Degraded', variant: 'warning', icon: AlertTriangle },
  offline: { label: 'Offline', variant: 'muted', icon: WifiOff },
}

export function DeviceStatusBadge({ status }: { status: DeviceStatus }) {
  const config = DEVICE_STATUS[status] ?? DEVICE_STATUS.offline
  const Icon = config.icon
  const { t } = useLanguage()
  return (
    <Badge variant={config.variant}>
      <Icon className="h-3 w-3" />
      {t(config.label)}
    </Badge>
  )
}

export function SeverityBadge({ severity }: { severity: AlertSeverity }) {
  const map = {
    info: { label: 'Info', variant: 'muted' as const },
    warning: { label: 'Warning', variant: 'warning' as const },
    critical: { label: 'Critical', variant: 'danger' as const },
  }
  const config = map[severity] ?? map.info
  const { t } = useLanguage()
  return <Badge variant={config.variant}>{t(config.label)}</Badge>
}

export function AlertStatusBadge({ status }: { status: AlertStatus }) {
  const map = {
    new: { label: 'New', variant: 'danger' as const },
    acknowledged: { label: 'Acknowledged', variant: 'warning' as const },
    resolved: { label: 'Resolved', variant: 'safe' as const },
  }
  const config = map[status] ?? map.new
  const { t } = useLanguage()
  return <Badge variant={config.variant}>{t(config.label)}</Badge>
}

export function CalibrationBadge({ status }: { status: CalibrationStatus }) {
  const { t } = useLanguage()
  if (status === 'calibrated') {
    return (
      <Badge variant="safe">
        <CheckCircle2 className="h-3 w-3" />
        {t('Calibrated')}
      </Badge>
    )
  }
  return (
    <Badge variant="muted">
      <CircleSlash className="h-3 w-3" />
      {t('Uncalibrated')}
    </Badge>
  )
}

export function SourceBadge({ source, className }: { source: ReadingSource; className?: string }) {
  const { t } = useLanguage()
  if (source === 'demo') {
    return (
      <Badge variant="warning" className={className}>
        <FlaskConical className="h-3 w-3" />
        {t('Demo data')}
      </Badge>
    )
  }
  return (
    <Badge variant="default" className={className}>
      <Cpu className="h-3 w-3" />
      {t('Hardware')}
    </Badge>
  )
}

export function ModeBadge({ mode, className }: { mode: SystemMode; className?: string }) {
  const { t } = useLanguage()
  if (mode === 'demo') {
    return (
      <Badge variant="warning" className={cn('gap-1.5', className)}>
        <FlaskConical className="h-3 w-3" />
        {t('Demo mode')}
      </Badge>
    )
  }
  if (mode === 'live') {
    return (
      <Badge variant="safe" className={className}>
        <Activity className="h-3 w-3" />
        {t('Live mode')}
      </Badge>
    )
  }
  return (
    <Badge variant="danger" className={className}>
      <WifiOff className="h-3 w-3" />
      {t('Disconnected')}
    </Badge>
  )
}

export function CommandStatusBadge({ status }: { status: string }) {
  const variant =
    status === 'executed'
      ? 'safe'
      : status === 'failed' || status === 'timed_out'
        ? 'danger'
        : status === 'acknowledged' || status === 'sent'
          ? 'default'
          : 'muted'
  const { t } = useLanguage()
  return (
    <Badge variant={variant as 'safe' | 'danger' | 'default' | 'muted'}>
      {status === 'timed_out' ? <Clock3 className="h-3 w-3" /> : null}
      {t(COMMAND_STATUS_LABEL[status] ?? status)}
    </Badge>
  )
}

export function InlineMeta({ children, className }: { children: ReactNode; className?: string }) {
  return <span className={cn('text-2xs text-ink-faint', className)}>{children}</span>
}
