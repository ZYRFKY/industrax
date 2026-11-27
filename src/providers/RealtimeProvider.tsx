import { useEffect, useRef } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { useAuth } from './AuthProvider'
import { useToast } from './ToastProvider'
import { bootRuntime, isDemoMode, repository, simulator } from '@/iot'
import type { RepoScope } from '@/services/demo/store'
import type { Alert } from '@/lib/types'

const SCOPE_KEYS: Record<RepoScope, string[]> = {
  readings: ['readings', 'latest-readings', 'devices'],
  alerts: ['alerts', 'incidents', 'notifications', 'latest-readings'],
  incidents: ['incidents', 'alerts'],
  devices: ['devices', 'latest-readings', 'facilities'],
  facilities: ['facilities', 'devices'],
  commands: ['commands', 'command-logs', 'devices'],
  activity: ['activity'],
  notifications: ['notifications'],
  members: ['members'],
  organization: ['organization'],
  all: [
    'organization',
    'members',
    'facilities',
    'devices',
    'readings',
    'latest-readings',
    'alerts',
    'incidents',
    'commands',
    'command-logs',
    'activity',
    'notifications',
    'notification-prefs',
  ],
}

/**
 * Bridges repository change events into TanStack Query invalidation, boots the
 * demo transport, scopes the simulator to the signed-in organization, and
 * raises desktop toasts for newly arrived critical alerts.
 */
export function RealtimeProvider({ children }: { children: ReactNode }) {
  const { profile } = useAuth()
  const queryClient = useQueryClient()
  const { toast } = useToast()
  const pending = useRef<Set<string>>(new Set())
  const flushTimer = useRef<number | null>(null)
  const seenAlerts = useRef<Set<string>>(new Set())
  const initialisedAlerts = useRef(false)

  useEffect(() => {
    void bootRuntime()
  }, [])

  useEffect(() => {
    if (!profile?.organizationId) return
    if (isDemoMode) {
      void simulator.ensureRunning(profile.organizationId)
    }
  }, [profile?.organizationId])

  useEffect(() => {
    const unsubscribe = repository.subscribe((scope) => {
      SCOPE_KEYS[scope].forEach((key) => pending.current.add(key))
      if (flushTimer.current !== null) return
      flushTimer.current = window.setTimeout(() => {
        pending.current.forEach((key) => {
          void queryClient.invalidateQueries({ queryKey: [key] })
        })
        pending.current.clear()
        flushTimer.current = null
      }, 120)
    })
    return () => {
      unsubscribe()
      if (flushTimer.current !== null) window.clearTimeout(flushTimer.current)
    }
  }, [queryClient])

  useEffect(() => {
    if (!profile?.organizationId) return
    let cancelled = false
    const check = async () => {
      try {
        const alerts = await repository.listAlerts(profile.organizationId!)
        if (cancelled) return
        const ids = new Set(alerts.map((a) => a.id))
        if (!initialisedAlerts.current) {
          seenAlerts.current = ids
          initialisedAlerts.current = true
          return
        }
        const fresh = alerts.filter(
          (a) =>
            !seenAlerts.current.has(a.id) &&
            a.status === 'new' &&
            (a.severity === 'critical' || a.type === 'gas_warning'),
        )
        seenAlerts.current = ids
        fresh.slice(0, 2).forEach((alert: Alert) => {
          toast({
            title: alert.title,
            description:
              alert.severity === 'critical'
                ? 'Critical alert. Acknowledge in the Alert Center and verify the area.'
                : 'Warning threshold exceeded. Review the reading and device status.',
            variant: alert.severity === 'critical' ? 'danger' : 'warning',
            duration: alert.severity === 'critical' ? 12000 : 7000,
            action: { label: 'Open alert center', href: '/app/alerts' },
          })
        })
      } catch {
        /* noop */
      }
    }
    void check()
    const interval = window.setInterval(check, 5000)
    return () => {
      cancelled = true
      window.clearInterval(interval)
    }
  }, [profile?.organizationId, toast])

  return <>{children}</>
}
