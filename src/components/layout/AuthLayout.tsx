import { Link } from 'react-router-dom'
import { ArrowLeft, CheckCircle2, ShieldCheck } from 'lucide-react'
import { BrandMark } from '@/components/domain/Brand'
import { ModeBadge } from '@/components/domain/StatusBadge'
import { isDemoMode } from '@/iot'
import { env } from '@/lib/env'
import { LanguageSwitcher } from '@/components/domain/LanguageSwitcher'
import { useLanguage } from '@/providers/LanguageProvider'

export function AuthLayout({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string
  subtitle: string
  children: React.ReactNode
  footer?: React.ReactNode
}) {
  const { t } = useLanguage()
  return (
    <div className="min-h-screen bg-background lg:grid lg:grid-cols-[1.05fr_1fr]">
      <aside className="relative hidden overflow-hidden border-r border-border bg-surface-deep lg:flex lg:flex-col lg:justify-between lg:p-10">
        <div className="pointer-events-none absolute inset-0 grid-backdrop opacity-60" />
        <div className="relative">
           <BrandMark size="lg" subtitle={t('Industrial gas safety')} />
        </div>

        <div className="relative max-w-md">
          <div className="mb-5 flex items-center gap-2">
            <ModeBadge mode={isDemoMode ? 'demo' : 'live'} />
            <span className="text-[10px] uppercase tracking-label text-ink-faint">
               {isDemoMode ? t('Local demo workspace') : t('Cloud workspace')}
            </span>
          </div>
          <h2 className="font-display text-3xl font-semibold leading-tight text-ink">
             {t('Gas safety operations, without blind spots.')}
          </h2>
          <p className="mt-4 text-sm leading-relaxed text-ink-muted">
             {t('Monitor MQ-2 sensor telemetry, verify device health, acknowledge alerts and control approved non-safety equipment — with organization-isolated access and a complete audit trail.')}
          </p>

          <div className="mt-8 space-y-3 border-t border-border pt-6">
            {[
               'Local alarm logic stays authoritative on the device',
               'Raw ADC and calibrated estimates are never conflated',
               'Role-based access enforced in the interface and database',
               'Every command acknowledged by the device before “executed”',
            ].map((item) => (
              <div key={item} className="flex items-start gap-2.5">
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent" />
                 <p className="text-xs leading-relaxed text-ink-muted">{t(item)}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="relative flex items-center justify-between border-t border-border pt-5">
          <div className="flex items-center gap-2 text-2xs text-ink-faint">
            <ShieldCheck className="h-3.5 w-3.5 text-ink-faint" />
             {t('Organization data isolation · RLS ready')}
          </div>
          <span className="font-mono text-[10px] text-ink-faint">v1.0</span>
        </div>
      </aside>

      <main className="flex min-h-screen flex-col">
        <div className="flex items-center justify-between px-5 py-5 sm:px-8 lg:hidden">
          <BrandMark />
           <div className="flex items-center gap-2">
             <LanguageSwitcher />
             <Link to="/" className="text-2xs text-ink-muted hover:text-ink">
               {t('Back to site')}
             </Link>
           </div>
        </div>
        <div className="flex flex-1 items-center justify-center px-5 py-8 sm:px-8">
          <div className="w-full max-w-[420px]">
            <Link
              to="/"
              className="mb-8 hidden items-center gap-1.5 text-2xs text-ink-faint transition-colors hover:text-ink lg:inline-flex"
            >
               <ArrowLeft className="h-3 w-3" /> {t('Back to industrax.io')}
            </Link>
            <h1 className="font-display text-2xl font-semibold tracking-tight text-ink">{title}</h1>
            <p className="mt-2 text-xs leading-relaxed text-ink-muted">{subtitle}</p>
            <div className="mt-7">{children}</div>
            {footer ? <div className="mt-6">{footer}</div> : null}
          </div>
        </div>
        <div className="px-5 py-5 text-center text-[10px] text-ink-faint sm:px-8">
           {env.appName} · {isDemoMode ? t('Demo authentication — no external email is sent') : t('Supabase authentication')}
        </div>
      </main>
    </div>
  )
}
