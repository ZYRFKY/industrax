import * as React from 'react'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '@/lib/utils'
import { useLanguage } from '@/providers/LanguageProvider'

const badgeVariants = cva(
  'inline-flex items-center gap-1.5 rounded border px-2 py-0.5 text-2xs font-medium uppercase tracking-label',
  {
    variants: {
      variant: {
        default: 'border-accent/30 bg-accent/10 text-accent',
        safe: 'border-safe/30 bg-safe/10 text-safe',
        warning: 'border-warn/35 bg-warn/10 text-warn',
        danger: 'border-danger/35 bg-danger/10 text-danger',
        muted: 'border-border bg-white/[0.04] text-ink-muted',
        outline: 'border-border-strong text-ink-muted',
        dark: 'border-white/10 bg-black/30 text-ink',
      },
    },
    defaultVariants: { variant: 'default' },
  },
)

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, children, ...props }: BadgeProps) {
  const { t } = useLanguage()
  return (
    <span className={cn(badgeVariants({ variant }), className)} {...props}>
      {typeof children === 'string' ? t(children) : children}
    </span>
  )
}

export { Badge, badgeVariants }
