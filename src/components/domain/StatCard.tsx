import type { LucideIcon } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { cn } from '@/lib/utils'
import { useLanguage } from '@/providers/LanguageProvider'

export function StatCard({
  label,
  value,
  hint,
  icon: Icon,
  tone = 'default',
  footer,
  loading,
  className,
}: {
  label: string
  value: React.ReactNode
  hint?: string
  icon?: LucideIcon
  tone?: 'default' | 'safe' | 'warning' | 'danger' | 'accent'
  footer?: React.ReactNode
  loading?: boolean
  className?: string
}) {
  const { t } = useLanguage()
  const toneClasses = {
    default: 'text-ink',
    safe: 'text-safe',
    warning: 'text-warn',
    danger: 'text-danger',
    accent: 'text-accent',
  }
  const iconClasses = {
    default: 'text-ink-muted bg-white/[0.04] border-border',
    safe: 'text-safe bg-safe/10 border-safe/20',
    warning: 'text-warn bg-warn/10 border-warn/25',
    danger: 'text-danger bg-danger/10 border-danger/25',
    accent: 'text-accent bg-accent/10 border-accent/25',
  }
  return (
    <Card className={cn('relative overflow-hidden p-4', className)}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
           <p className="label-caps">{t(label)}</p>
          {loading ? (
            <Skeleton className="mt-3 h-8 w-20" />
          ) : (
            <p className={cn('mono-readout mt-2 text-[1.7rem] font-semibold leading-none', toneClasses[tone])}>
              {value}
            </p>
          )}
           {hint ? <p className="mt-2 text-2xs leading-relaxed text-ink-faint">{t(hint)}</p> : null}
        </div>
        {Icon ? (
          <span className={cn('flex h-8 w-8 shrink-0 items-center justify-center rounded border', iconClasses[tone])}>
            <Icon className="h-4 w-4" />
          </span>
        ) : null}
      </div>
      {footer ? <div className="mt-3 border-t border-border pt-2.5">{footer}</div> : null}
    </Card>
  )
}
