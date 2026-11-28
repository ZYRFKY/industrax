import * as React from 'react'
import { Eye, EyeOff } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'
import { useLanguage } from '@/providers/LanguageProvider'

export const PasswordInput = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  ({ className, ...props }, ref) => {
    const [visible, setVisible] = React.useState(false)
    const { t } = useLanguage()
    return (
      <div className="relative">
        <Input ref={ref} type={visible ? 'text' : 'password'} className={cn('pr-10', className)} {...props} />
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-ink-faint transition-colors hover:text-ink"
           aria-label={visible ? t('Hide password') : t('Show password')}
        >
          {visible ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
        </button>
      </div>
    )
  },
)
PasswordInput.displayName = 'PasswordInput'

export function FieldError({ message }: { message?: string }) {
  if (!message) return null
  return <p className="mt-1 text-[11px] text-danger">{message}</p>
}

export function FormField({
  label,
  htmlFor,
  hint,
  error,
  children,
  className,
}: {
  label: string
  htmlFor: string
  hint?: React.ReactNode
  error?: string
  children: React.ReactNode
  className?: string
}) {
  const { t } = useLanguage()
  return (
    <div className={className}>
      <div className="mb-1.5 flex items-center justify-between">
        <label htmlFor={htmlFor} className="text-xs font-medium text-ink-muted">
           {t(label)}
        </label>
         {hint ? <span className="text-[10px] text-ink-faint">{typeof hint === 'string' ? t(hint) : hint}</span> : null}
      </div>
      {children}
       <FieldError message={error ? t(error) : undefined} />
    </div>
  )
}
