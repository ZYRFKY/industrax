import { Navigate, useLocation } from 'react-router-dom'
import { Hexagon, Lock } from 'lucide-react'
import { useAuth } from '@/providers/AuthProvider'
import { usePermissions } from '@/hooks/useWorkspace'
import type { Permission } from '@/lib/constants'
import { Button } from '@/components/ui/button'
import { Link } from 'react-router-dom'
import { useLanguage } from '@/providers/LanguageProvider'

export function FullPageLoader({ label = 'Establishing secure session' }: { label?: string }) {
  const { t } = useLanguage()
  return (
    <div className="flex min-h-screen items-center justify-center bg-background">
      <div className="flex flex-col items-center gap-4">
        <span className="flex h-11 w-11 animate-pulse items-center justify-center rounded-md border border-accent/30 bg-accent/10">
          <Hexagon className="h-5 w-5 text-accent" />
        </span>
        <div className="text-center">
          <p className="font-display text-sm font-semibold tracking-[0.16em] text-ink">INDUSTRAX</p>
         <p className="mt-1.5 text-2xs text-ink-faint">{t(label)}</p>
        </div>
      </div>
    </div>
  )
}

export function RequireAuth({ children }: { children: React.ReactNode }) {
  const { profile, loading } = useAuth()
  const location = useLocation()
  if (loading) return <FullPageLoader />
  if (!profile) return <Navigate to="/login" state={{ from: location.pathname }} replace />
  if (!profile.emailVerified) return <Navigate to="/verify-email" replace />
  if (!profile.organizationId) return <Navigate to="/login" replace />
  return <>{children}</>
}

export function RequirePermission({ permission, children }: { permission: Permission; children: React.ReactNode }) {
  const { can, role } = usePermissions()
  const { t } = useLanguage()
  if (!can(permission)) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="max-w-md rounded-lg border border-border bg-surface p-8 text-center">
          <span className="mx-auto flex h-10 w-10 items-center justify-center rounded-md border border-warn/25 bg-warn/10 text-warn">
            <Lock className="h-4 w-4" />
          </span>
           <h1 className="mt-4 text-base font-semibold text-ink">{t('Access restricted')}</h1>
          <p className="mt-2 text-xs leading-relaxed text-ink-muted">
             {t('Your role ({{role}}) does not include this capability. Role permissions are enforced in the interface and by database row-level security.', { role: role ?? t('none') })}
          </p>
          <Button asChild variant="secondary" className="mt-5">
             <Link to="/app">{t('Return to overview')}</Link>
          </Button>
        </div>
      </div>
    )
  }
  return <>{children}</>
}
