import { Link, NavLink } from 'react-router-dom'
import { ChevronLeft, ChevronRight, Hexagon, X } from 'lucide-react'
import { NAV_GROUPS } from '@/lib/nav'
import { ROLE_LABEL } from '@/lib/constants'
import { useAuth } from '@/providers/AuthProvider'
import { usePermissions, useSimulatorSnapshot, useSystemMode, useWorkspace } from '@/hooks/useWorkspace'
import { ModeBadge, StatusDot } from '@/components/domain/StatusBadge'
import { cn } from '@/lib/utils'
import { useLanguage } from '@/providers/LanguageProvider'

export function Sidebar({
  collapsed,
  onToggle,
  mobileOpen,
  onMobileClose,
}: {
  collapsed: boolean
  onToggle: () => void
  mobileOpen: boolean
  onMobileClose: () => void
}) {
  const { profile } = useAuth()
  const { can } = usePermissions()
  const { mode } = useSystemMode()
  const sim = useSimulatorSnapshot()
  const { stats } = useWorkspace()
  const { t } = useLanguage()

  const content = (
    <div className="flex h-full flex-col">
      <div className={cn('flex h-14 items-center border-b border-border px-3', collapsed ? 'justify-center' : 'justify-between')}>
        <Link to="/app" className="flex min-w-0 items-center gap-2.5" onClick={onMobileClose}>
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded border border-accent/30 bg-accent/10">
            <Hexagon className="h-4 w-4 text-accent" strokeWidth={2.2} />
          </span>
          {!collapsed ? (
            <span className="min-w-0">
              <span className="block font-display text-sm font-bold leading-none tracking-[0.14em] text-ink">
                INDUSTRAX
              </span>
              <span className="mt-1 block text-[9px] uppercase tracking-[0.22em] text-ink-faint">
                 {t('IIoT safety platform')}
              </span>
            </span>
          ) : null}
        </Link>
        <button
          type="button"
          onClick={onMobileClose}
          className="rounded p-1.5 text-ink-muted hover:bg-white/5 hover:text-ink lg:hidden"
           aria-label={t('Close navigation')}
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <nav className="no-scrollbar flex-1 overflow-y-auto px-2 py-3">
        {NAV_GROUPS.map((group) => {
          const items = group.items.filter((item) => !item.permission || can(item.permission))
          if (items.length === 0) return null
          return (
            <div key={group.label} className="mb-4">
              {!collapsed ? <p className="label-caps mb-1.5 px-2.5">{t(group.label)}</p> : null}
              <div className="space-y-0.5">
                {items.map((item) => {
                  const Icon = item.icon
                  const showAlertBadge = item.badge === 'alerts' && stats.activeWarnings > 0
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      end={item.end}
                      onClick={onMobileClose}
                      title={collapsed ? t(item.label) : undefined}
                      className={({ isActive }) =>
                        cn('nav-item relative', isActive && 'nav-item-active', collapsed && 'justify-center px-0 py-2.5')
                      }
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      {!collapsed ? <span className="truncate">{t(item.label)}</span> : null}
                      {showAlertBadge && !collapsed ? (
                        <span className="ml-auto flex h-4 min-w-4 items-center justify-center rounded bg-warn/15 px-1 font-mono text-[9px] font-semibold text-warn">
                          {stats.activeWarnings}
                        </span>
                      ) : null}
                      {showAlertBadge && collapsed ? (
                        <span className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-warn" />
                      ) : null}
                    </NavLink>
                  )
                })}
              </div>
            </div>
          )
        })}
      </nav>

      <div className="border-t border-border p-2.5">
        {!collapsed ? (
          <div className="mb-2 rounded-md border border-border bg-surface-deep/50 p-2.5">
            <div className="flex items-center justify-between gap-2">
              <ModeBadge mode={mode} />
              {mode === 'demo' ? (
                <span className="flex items-center gap-1 text-[9px] uppercase tracking-label text-ink-faint">
                  <StatusDot tone={sim.running ? 'accent' : 'warning'} pulse={sim.running} />
              {sim.running ? t('Simulating') : t('Paused')}
                </span>
              ) : null}
            </div>
            <p className="mt-2 truncate text-2xs text-ink-muted">
              {profile?.fullName} · {profile ? t(ROLE_LABEL[profile.role]) : '—'}
            </p>
          </div>
        ) : null}
        <button
          type="button"
          onClick={onToggle}
          className="hidden w-full items-center justify-center gap-2 rounded px-2 py-1.5 text-2xs text-ink-faint transition-colors hover:bg-white/5 hover:text-ink lg:flex"
          aria-label={collapsed ? t('Expand sidebar') : t('Collapse sidebar')}
        >
          {collapsed ? <ChevronRight className="h-3.5 w-3.5" /> : <ChevronLeft className="h-3.5 w-3.5" />}
          {!collapsed ? t('Collapse') : null}
        </button>
      </div>
    </div>
  )

  return (
    <>
      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-40 hidden border-r border-border bg-surface-deep transition-[width] duration-200 lg:block',
          collapsed ? 'w-[68px]' : 'w-[244px]',
        )}
      >
        {content}
      </aside>

      {mobileOpen ? (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            type="button"
             aria-label={t('Close navigation overlay')}
            className="absolute inset-0 bg-black/65 backdrop-blur-sm"
            onClick={onMobileClose}
          />
          <aside className="absolute inset-y-0 left-0 w-[264px] border-r border-border-strong bg-surface-deep shadow-lift">
            {content}
          </aside>
        </div>
      ) : null}
    </>
  )
}
