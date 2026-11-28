import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { AlertTriangle, CheckCircle2, Info, ShieldAlert, X } from 'lucide-react'
import { cn, uid } from '@/lib/utils'
import { useLanguage } from './LanguageProvider'

export type ToastVariant = 'default' | 'success' | 'warning' | 'danger' | 'info'

export interface ToastInput {
  title: string
  description?: string
  variant?: ToastVariant
  duration?: number
  action?: { label: string; href?: string; onClick?: () => void }
}

interface ToastItem extends ToastInput {
  id: string
}

interface ToastContextValue {
  toast: (input: ToastInput) => string
  dismiss: (id: string) => void
}

const ToastContext = createContext<ToastContextValue | null>(null)

const ICONS = {
  default: Info,
  info: Info,
  success: CheckCircle2,
  warning: AlertTriangle,
  danger: ShieldAlert,
}

const STYLES: Record<ToastVariant, string> = {
  default: 'border-border-strong bg-surface',
  info: 'border-accent/30 bg-surface',
  success: 'border-safe/35 bg-surface',
  warning: 'border-warn/40 bg-surface',
  danger: 'border-danger/50 bg-surface',
}

const ICON_STYLES: Record<ToastVariant, string> = {
  default: 'text-ink-muted',
  info: 'text-accent',
  success: 'text-safe',
  warning: 'text-warn',
  danger: 'text-danger',
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const { t } = useLanguage()
  const [toasts, setToasts] = useState<ToastItem[]>([])
  const timers = useRef<Map<string, number>>(new Map())

  const dismiss = useCallback((id: string) => {
    setToasts((current) => current.filter((t) => t.id !== id))
    const timer = timers.current.get(id)
    if (timer) window.clearTimeout(timer)
    timers.current.delete(id)
  }, [])

  const toast = useCallback(
    (input: ToastInput) => {
      const id = uid('toast')
      setToasts((current) => [...current.slice(-3), { ...input, id }])
      const duration = input.duration ?? (input.variant === 'danger' ? 9000 : 5000)
      const timer = window.setTimeout(() => dismiss(id), duration)
      timers.current.set(id, timer)
      return id
    },
    [dismiss],
  )

  useEffect(() => {
    const map = timers.current
    return () => {
      map.forEach((timer) => window.clearTimeout(timer))
      map.clear()
    }
  }, [])

  return (
    <ToastContext.Provider value={{ toast, dismiss }}>
      {children}
      <div
        aria-live="polite"
        aria-atomic="false"
        className="pointer-events-none fixed bottom-4 right-4 z-[100] flex w-[calc(100vw-2rem)] max-w-sm flex-col gap-2"
      >
        {toasts.map((item) => {
          const variant = item.variant ?? 'default'
          const Icon = ICONS[variant]
          return (
            <div
              key={item.id}
              role="status"
              className={cn(
                'pointer-events-auto animate-slide-up rounded-lg border p-3.5 shadow-lift backdrop-blur',
                STYLES[variant],
              )}
            >
              <div className="flex items-start gap-3">
                <Icon className={cn('mt-0.5 h-4 w-4 shrink-0', ICON_STYLES[variant])} />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-ink">{t(item.title)}</p>
                  {item.description ? (
                    <p className="mt-1 text-xs leading-relaxed text-ink-muted">{t(item.description)}</p>
                  ) : null}
                  {item.action ? (
                    <a
                      href={item.action.href}
                      onClick={() => {
                        item.action?.onClick?.()
                        dismiss(item.id)
                      }}
                      className="mt-2 inline-flex text-xs font-medium text-accent hover:underline"
                    >
                      {t(item.action.label)}
                    </a>
                  ) : null}
                </div>
                <button
                  type="button"
                  onClick={() => dismiss(item.id)}
                   aria-label={t('Dismiss notification')}
                  className="rounded p-1 text-ink-faint transition-colors hover:bg-white/5 hover:text-ink"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )
        })}
      </div>
    </ToastContext.Provider>
  )
}

export function useToast(): ToastContextValue {
  const context = useContext(ToastContext)
  if (!context) throw new Error('useToast must be used inside ToastProvider')
  return context
}
