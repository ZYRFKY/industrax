import { cn } from '@/lib/utils'
import { useLanguage } from '@/providers/LanguageProvider'

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
  className,
}: {
  eyebrow?: string
  title: string
  description?: string
  actions?: React.ReactNode
  className?: string
}) {
  const { t } = useLanguage()
  return (
    <div className={cn('flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between', className)}>
      <div className="min-w-0">
        {eyebrow ? <p className="label-caps mb-1.5">{t(eyebrow)}</p> : null}
        <h1 className="font-display text-xl font-semibold tracking-tight text-ink sm:text-2xl">{t(title)}</h1>
        {description ? (
          <p className="mt-1.5 max-w-2xl text-xs leading-relaxed text-ink-muted">{t(description)}</p>
        ) : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  )
}

export function SectionHeader({
  title,
  description,
  actions,
  className,
}: {
  title: string
  description?: string
  actions?: React.ReactNode
  className?: string
}) {
  const { t } = useLanguage()
  return (
    <div className={cn('flex items-center justify-between gap-3', className)}>
      <div>
        <h2 className="text-sm font-semibold text-ink">{t(title)}</h2>
        {description ? <p className="mt-0.5 text-2xs text-ink-faint">{t(description)}</p> : null}
      </div>
      {actions}
    </div>
  )
}
