import type { LucideIcon } from 'lucide-react'
import { Inbox } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useLanguage } from '@/providers/LanguageProvider'

export function EmptyState({
  icon: Icon = Inbox,
  title,
  description,
  action,
  className,
  compact,
}: {
  icon?: LucideIcon
  title: string
  description?: string
  action?: React.ReactNode
  className?: string
  compact?: boolean
}) {
  const { t } = useLanguage()
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center rounded-lg border border-dashed border-border-strong bg-white/[0.012] px-6 text-center',
        compact ? 'py-8' : 'py-14',
        className,
      )}
    >
      <span className="flex h-10 w-10 items-center justify-center rounded-md border border-border bg-surface-deep/60 text-ink-faint">
        <Icon className="h-5 w-5" />
      </span>
       <p className="mt-4 text-sm font-medium text-ink">{t(title)}</p>
      {description ? (
         <p className="mt-1.5 max-w-sm text-xs leading-relaxed text-ink-muted">{t(description)}</p>
      ) : null}
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  )
}
