import { useEffect, useState } from 'react'
import { Link, Outlet, useLocation } from 'react-router-dom'
import { FlaskConical, PauseCircle, X } from 'lucide-react'
import { Sidebar } from './Sidebar'
import { Topbar } from './Topbar'
import { useSimulatorSnapshot } from '@/hooks/useWorkspace'
import { isDemoMode } from '@/iot'
import { cn } from '@/lib/utils'
import { useLanguage } from '@/providers/LanguageProvider'

function DemoRibbon() {
  const sim = useSimulatorSnapshot()
  const { t } = useLanguage()
  const [hidden, setHidden] = useState(() => localStorage.getItem('industrax.hide-demo-ribbon') === '1')
  if (!isDemoMode || hidden) return null
  return (
    <div className="flex items-center justify-between gap-3 border-b border-warn/20 bg-warn/[0.055] px-4 py-1.5 sm:px-6">
      <div className="flex min-w-0 items-center gap-2">
        <FlaskConical className="h-3.5 w-3.5 shrink-0 text-warn" />
        <p className="truncate text-[11px] text-ink-muted">
           <span className="font-medium text-warn">{t('DEMO MODE.')}</span> {t('Telemetry is simulated and clearly labelled. Not connected to physical hardware and not for safety-critical decisions.')}
          {!sim.running ? (
            <span className="ml-1 inline-flex items-center gap-1 text-ink-faint">
               <PauseCircle className="h-3 w-3" /> {t('Simulation paused.')}
            </span>
          ) : null}
        </p>
      </div>
      <div className="flex shrink-0 items-center gap-3">
        <Link to="/app/demo" className="hidden text-[11px] font-medium text-warn hover:underline sm:block">
           {t('Open simulator')}
        </Link>
        <button
          type="button"
           aria-label={t('Dismiss demo banner')}
          onClick={() => {
            localStorage.setItem('industrax.hide-demo-ribbon', '1')
            setHidden(true)
          }}
          className="rounded p-1 text-ink-faint hover:bg-white/5 hover:text-ink"
        >
          <X className="h-3 w-3" />
        </button>
      </div>
    </div>
  )
}

export function AppShell() {
  const location = useLocation()
  const [collapsed, setCollapsed] = useState(
    () => localStorage.getItem('industrax.sidebar.collapsed') === '1',
  )
  const [mobileOpen, setMobileOpen] = useState(false)
  const { t } = useLanguage()

  useEffect(() => {
    setMobileOpen(false)
    window.scrollTo({ top: 0 })
  }, [location.pathname])

  const toggle = () => {
    setCollapsed((current) => {
      localStorage.setItem('industrax.sidebar.collapsed', current ? '0' : '1')
      return !current
    })
  }

  return (
    <div className="min-h-screen bg-background">
      <Sidebar collapsed={collapsed} onToggle={toggle} mobileOpen={mobileOpen} onMobileClose={() => setMobileOpen(false)} />
      <div className={cn('min-h-screen transition-[padding] duration-200', collapsed ? 'lg:pl-[68px]' : 'lg:pl-[244px]')}>
        <Topbar onMenu={() => setMobileOpen(true)} />
        <DemoRibbon />
        <main className="mx-auto w-full max-w-[1560px] px-4 py-5 sm:px-6 lg:px-8">
          <Outlet />
        </main>
        <footer className="mx-auto flex w-full max-w-[1560px] flex-wrap items-center justify-between gap-2 px-4 pb-6 pt-2 text-[10px] text-ink-faint sm:px-6 lg:px-8">
           <span>{t('INDUSTRAX · Industrial gas monitoring & safety operations')}</span>
           <span className="font-mono">
             {isDemoMode ? t('DEMO WORKSPACE · LOCAL PERSISTENCE') : t('LIVE WORKSPACE · SUPABASE CLOUD')}
          </span>
        </footer>
      </div>
    </div>
  )
}
