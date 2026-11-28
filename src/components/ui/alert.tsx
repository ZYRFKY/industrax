import { AlertTriangle, CheckCircle2, Info, ShieldAlert } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useLanguage } from '@/providers/LanguageProvider'

const STYLES = {
  info: 'border-accent/25 bg-accent/[0.07] text-ink',
  success: 'border-safe/25 bg-safe/[0.07] text-ink',
  warning: 'border-warn/30 bg-warn/[0.08] text-ink',
  danger: 'border-danger/35 bg-danger/[0.08] text-ink',
} as const

const ICONS = {
  info: Info,
  success: CheckCircle2,
  warning: AlertTriangle,
  danger: ShieldAlert,
} as const

const ICON_COLORS = {
  info: 'text-accent',
  success: 'text-safe',
  warning: 'text-warn',
  danger: 'text-danger',
} as const

export function Alert({
  variant = 'info',
  title,
  children,
  className,
  action,
}: {
  variant?: keyof typeof STYLES
  title?: string
  children?: React.ReactNode
  className?: string
  action?: React.ReactNode
  }) {
  const Icon = ICONS[variant]
  const { t } = useLanguage()
  return (
    <div role="alert" className={cn('flex items-start gap-3 rounded-md border p-3.5', STYLES[variant], className)}>
      <Icon className={cn('mt-0.5 h-4 w-4 shrink-0', ICON_COLORS[variant])} />
      <div className="min-w-0 flex-1">
        {title ? <p className="text-xs font-semibold text-ink">{t(title)}</p> : null}
        {children ? <div className="mt-1 text-xs leading-relaxed text-ink-muted">{typeof children === 'string' ? t(children) : children}</div> : null}
      </div>
      {action}
    </div>
  )
}
