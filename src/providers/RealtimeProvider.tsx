import { useEffect, useRef } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useLocation } from 'react-router-dom'
import type { ReactNode } from 'react'
import { useAuth } from './AuthProvider'
import { useToast } from './ToastProvider'
import { bootRuntime, isDemoMode, repository, simulator } from '@/iot'
import type { RepoScope } from '@/services/demo/store'
import type { Alert } from '@/lib/types'
import { alertSound } from '@/lib/alertSound'
import { useLanguage } from './LanguageProvider'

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
 * raises desktop toasts for newly arrived warning and danger alerts. Browser
 * sirens follow the latest gas reading status while a matching gas alert is
 * active, so they stop when telemetry returns to safe or the alert is resolved.
 */
export function RealtimeProvider({ children }: { children: ReactNode }) {
  const { profile } = useAuth()
  const queryClient = useQueryClient()
  const { toast } = useToast()
  const { t } = useLanguage()
  const location = useLocation()
  const isWorkspaceRoute = location.pathname === '/app' || location.pathname.startsWith('/app/')
  const pending = useRef<Set<string>>(new Set())
  const flushTimer = useRef<number | null>(null)
  const seenAlerts = useRef<Set<string>>(new Set())
  const initialisedAlerts = useRef(false)

  useEffect(() => {
    void bootRuntime()
  }, [])

  useEffect(() => {
    const unlockAudio = () => alertSound.unlock()
    window.addEventListener('pointerdown', unlockAudio, { passive: true })
    window.addEventListener('keydown', unlockAudio)
    return () => {
      window.removeEventListener('pointerdown', unlockAudio)
      window.removeEventListener('keydown', unlockAudio)
    }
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
    if (!profile?.organizationId || !isWorkspaceRoute) {
      alertSound.syncActiveAlert(null)
      return
    }
    let cancelled = false
    let requestSequence = 0
    const check = async () => {
      const requestId = ++requestSequence
      try {
        const [alerts, latestReadings] = await Promise.all([
          repository.listAlerts(profile.organizationId!),
          repository.latestReadings(profile.organizationId!).catch(() => null),
        ])
        if (cancelled || requestId !== requestSequence) return
        if (latestReadings) {
          const activeGasDeviceIds = new Set(
            alerts
              .filter(
                (alert) =>
                  alert.status !== 'resolved' &&
                  (alert.type === 'gas_warning' || alert.type === 'gas_danger'),
              )
              .map((alert) => alert.deviceId)
              .filter((deviceId): deviceId is string => Boolean(deviceId)),
          )
          const activeSoundLevel = latestReadings.some(
            (reading) => reading.status === 'danger' && activeGasDeviceIds.has(reading.deviceId),
          )
            ? 'danger'
            : latestReadings.some(
                (reading) => reading.status === 'warning' && activeGasDeviceIds.has(reading.deviceId),
              )
              ? 'warning'
              : null
          alertSound.syncActiveAlert(activeSoundLevel)
        }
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
            (a.severity === 'critical' || a.type === 'gas_warning' || a.type === 'gas_danger'),
        )
        seenAlerts.current = ids
        fresh.slice(0, 2).forEach((alert: Alert) => {
          toast({
            title: t(alert.title),
            description:
              alert.severity === 'critical'
                ? t('Critical alert. Acknowledge in the Alert Center and verify the area.')
                : t('Warning threshold exceeded. Review the reading and device status.'),
            variant: alert.severity === 'critical' ? 'danger' : 'warning',
            duration: alert.severity === 'critical' ? 12000 : 7000,
            action: { label: t('Open alert center'), href: '/app/alerts' },
          })
        })
      } catch {
        /* noop */
      }
    }
    const unsubscribe = repository.subscribe((scope) => {
      if (scope === 'alerts' || scope === 'readings' || scope === 'all') {
        void check()
      }
    })
    void check()
    const interval = window.setInterval(check, 5000)
    return () => {
      cancelled = true
      requestSequence += 1
      unsubscribe()
      window.clearInterval(interval)
      alertSound.syncActiveAlert(null)
    }
  }, [profile?.organizationId, toast, t, isWorkspaceRoute])

  return <>{children}</>
}
