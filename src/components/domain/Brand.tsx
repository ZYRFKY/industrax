import { Link } from 'react-router-dom'
import { Hexagon } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useLanguage } from '@/providers/LanguageProvider'

export function BrandMark({
  size = 'md',
  to = '/',
  subtitle,
  className,
}: {
  size?: 'sm' | 'md' | 'lg'
  to?: string
  subtitle?: string
  className?: string
}) {
  const box = size === 'lg' ? 'h-10 w-10' : size === 'sm' ? 'h-7 w-7' : 'h-8 w-8'
  const icon = size === 'lg' ? 'h-5 w-5' : size === 'sm' ? 'h-3.5 w-3.5' : 'h-4 w-4'
  const text = size === 'lg' ? 'text-lg' : size === 'sm' ? 'text-xs' : 'text-sm'
  const { t } = useLanguage()
  return (
    <Link to={to} className={cn('flex items-center gap-2.5', className)}>
      <span
        className={cn(
          'flex shrink-0 items-center justify-center rounded border border-accent/30 bg-accent/10',
          box,
        )}
      >
        <Hexagon className={cn('text-accent', icon)} strokeWidth={2.2} />
      </span>
      <span className="min-w-0">
        <span className={cn('block font-display font-bold leading-none tracking-[0.16em] text-ink', text)}>
          INDUSTRAX
        </span>
        <span className="mt-1 block text-[9px] uppercase tracking-[0.22em] text-ink-faint">
          {subtitle ?? t('IIoT safety platform')}
        </span>
      </span>
    </Link>
  )
}
