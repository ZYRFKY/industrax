import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import {
  ChevronRight,
  FlaskConical,
  LogOut,
  Menu,
  Play,
  Settings,
  ShieldCheck,
  User,
  Volume2,
  VolumeX,
} from 'lucide-react'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { NotificationCenter } from './NotificationCenter'
import { LanguageSwitcher } from '@/components/domain/LanguageSwitcher'
import { ModeBadge, StatusDot } from '@/components/domain/StatusBadge'
import { useAuth } from '@/providers/AuthProvider'
import { useOrganization, usePermissions, useSimulatorSnapshot, useSystemMode } from '@/hooks/useWorkspace'
import { pageMeta } from '@/lib/nav'
import { ROLE_LABEL } from '@/lib/constants'
import { initials } from '@/lib/utils'
import { isDemoMode } from '@/iot'
import { useAlertSound } from '@/hooks/useAlertSound'
import { useLanguage } from '@/providers/LanguageProvider'

export function Topbar({ onMenu }: { onMenu: () => void }) {
  const { profile, signOut } = useAuth()
  const { can } = usePermissions()
  const { mode } = useSystemMode()
  const sim = useSimulatorSnapshot()
  const { data: org } = useOrganization()
  const location = useLocation()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const meta = pageMeta(location.pathname)
  const { enabled: alertSoundEnabled, toggle: toggleAlertSound, test: testAlertSound } = useAlertSound()
  const { t } = useLanguage()

  const handleSignOut = async () => {
    await signOut()
    queryClient.clear()
    navigate('/login')
  }

  return (
    <header className="sticky top-0 z-30 border-b border-border bg-background/85 backdrop-blur">
      <div className="flex h-14 items-center justify-between gap-3 px-4 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
           <Button variant="ghost" size="icon" className="lg:hidden" onClick={onMenu} aria-label={t('Open navigation')}>
            <Menu className="h-4 w-4" />
          </Button>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-label text-ink-faint">
              <span>{t(meta.group)}</span>
              <ChevronRight className="h-2.5 w-2.5" />
              <span className="truncate text-ink-muted">{t(meta.title)}</span>
            </div>
             <p className="truncate text-xs font-medium text-ink">{org?.name ?? t('Workspace')}</p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          {isDemoMode ? (
            <div className="mr-1 hidden items-center gap-2 rounded border border-warn/25 bg-warn/[0.07] px-2 py-1 md:flex">
              <StatusDot tone={sim.running ? 'warning' : 'muted'} pulse={sim.running} />
              <span className="font-mono text-[10px] font-medium uppercase tracking-label text-warn">
                 {t('Demo telemetry')}
              </span>
              <Link to="/app/demo" className="text-[10px] text-ink-faint underline-offset-2 hover:text-ink hover:underline">
                 {t('Simulator')}
              </Link>
            </div>
          ) : null}
          <ModeBadge mode={mode} className="hidden sm:inline-flex" />
          <LanguageSwitcher />
          <Button
            variant="ghost"
            size="icon"
            className="hidden text-ink-muted hover:text-accent sm:inline-flex"
            onClick={testAlertSound}
            aria-label={t('Test alert sound')}
            title={t('Test alert sound')}
          >
            <Play className="h-3.5 w-3.5" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className={alertSoundEnabled ? 'text-accent' : 'text-ink-faint'}
            onClick={toggleAlertSound}
            aria-label={alertSoundEnabled ? t('Disable alert sounds') : t('Enable alert sounds')}
            title={alertSoundEnabled ? t('Alert sounds enabled') : t('Enable alert sounds')}
          >
            {alertSoundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
          </Button>
          <NotificationCenter />
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                className="ml-1 flex items-center gap-2 rounded-md border border-transparent p-1 pr-2 transition-colors hover:border-border hover:bg-white/[0.03]"
                 aria-label={t('Account menu')}
              >
                <Avatar>
                  <AvatarFallback>{profile ? initials(profile.fullName) : 'IX'}</AvatarFallback>
                </Avatar>
                <span className="hidden text-left lg:block">
                  <span className="block text-xs font-medium leading-tight text-ink">{profile?.fullName}</span>
                  <span className="block text-[10px] leading-tight text-ink-faint">
                     {profile ? t(ROLE_LABEL[profile.role]) : ''}
                  </span>
                </span>
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuLabel>{profile?.email}</DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => navigate('/app/profile')}>
                <User /> Profile
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => navigate('/app/settings')}>
                <Settings /> Application settings
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => navigate('/app/settings/notifications')}>
                <ShieldCheck /> Notification settings
              </DropdownMenuItem>
              {can('simulator.control') ? (
                <DropdownMenuItem onClick={() => navigate('/app/demo')}>
                  <FlaskConical /> Demo simulator
                </DropdownMenuItem>
              ) : null}
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => void handleSignOut()} className="text-danger focus:text-danger">
                <LogOut /> Sign out
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    </header>
  )
}
