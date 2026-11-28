import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { Bell, CheckCheck, Command, Cpu, FlaskConical, ShieldAlert, WifiOff } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { useNotifications } from '@/hooks/useWorkspace'
import { repository } from '@/iot'
import { useAuth } from '@/providers/AuthProvider'
import { fmtRelative } from '@/lib/format'
import { cn } from '@/lib/utils'
import type { NotificationCategory } from '@/lib/types'
import { useLanguage } from '@/providers/LanguageProvider'

const ICONS: Record<NotificationCategory, typeof Bell> = {
  gas_warning: ShieldAlert,
  gas_danger: ShieldAlert,
  device_offline: WifiOff,
  device_recovered: Cpu,
  command: Command,
  system: FlaskConical,
}

export function NotificationCenter() {
  const { profile } = useAuth()
  const { data: notifications = [] } = useNotifications()
  const queryClient = useQueryClient()
  const { t } = useLanguage()
  const unread = notifications.filter((n) => !n.read).length

  const markRead = useMutation({
    mutationFn: (id: string) => repository.markNotificationRead(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['notifications'] }),
  })

  const markAll = useMutation({
    mutationFn: () => repository.markAllNotificationsRead(profile!.organizationId!, profile!.id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['notifications'] }),
  })

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
         <Button variant="ghost" size="icon" className="relative" aria-label={t('Notifications')}>
          <Bell className="h-4 w-4" />
          {unread > 0 ? (
            <span className="absolute right-1.5 top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-danger px-1 font-mono text-[9px] font-bold text-white">
              {unread > 9 ? '9+' : unread}
            </span>
          ) : null}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-[min(380px,calc(100vw-2rem))] p-0">
        <div className="flex items-center justify-between border-b border-border px-3.5 py-2.5">
          <div>
             <p className="text-xs font-semibold text-ink">{t('Notifications')}</p>
             <p className="text-2xs text-ink-faint">{unread} {t('unread')}</p>
          </div>
          <button
            type="button"
            disabled={unread === 0 || markAll.isPending}
            onClick={() => markAll.mutate()}
            className="flex items-center gap-1 text-2xs text-accent hover:underline disabled:opacity-40"
          >
            <CheckCheck className="h-3 w-3" />
             {t('Mark all read')}
          </button>
        </div>
        <div className="max-h-[380px] overflow-y-auto">
          {notifications.length === 0 ? (
             <p className="px-4 py-10 text-center text-xs text-ink-faint">{t('No notifications yet.')}</p>
          ) : (
            notifications.slice(0, 20).map((notification) => {
              const Icon = ICONS[notification.category] ?? Bell
              return (
                <Link
                  key={notification.id}
                  to={notification.link ?? '/app'}
                  onClick={() => {
                    if (!notification.read) markRead.mutate(notification.id)
                  }}
                  className={cn(
                    'flex gap-3 border-b border-border/60 px-3.5 py-3 transition-colors last:border-0 hover:bg-white/[0.03]',
                    !notification.read && 'bg-accent/[0.035]',
                  )}
                >
                  <span
                    className={cn(
                      'mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded border',
                      notification.severity === 'critical'
                        ? 'border-danger/30 bg-danger/10 text-danger'
                        : notification.severity === 'warning'
                          ? 'border-warn/30 bg-warn/10 text-warn'
                          : 'border-border bg-white/[0.03] text-ink-muted',
                    )}
                  >
                    <Icon className="h-3.5 w-3.5" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-start justify-between gap-2">
                       <span className="text-xs font-medium leading-snug text-ink">{t(notification.title)}</span>
                      {!notification.read ? <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-accent" /> : null}
                    </span>
                    <span className="mt-1 block line-clamp-2 text-2xs leading-relaxed text-ink-muted">
                       {t(notification.body)}
                    </span>
                     <span className="mt-1.5 block text-[10px] text-ink-faint">{t(fmtRelative(notification.createdAt))}</span>
                  </span>
                </Link>
              )
            })
          )}
        </div>
        <div className="border-t border-border p-2">
          <Link
            to="/app/settings/notifications"
            className="block rounded px-2 py-1.5 text-center text-2xs text-ink-muted hover:bg-white/5 hover:text-ink"
          >
             {t('Notification preferences')}
          </Link>
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
