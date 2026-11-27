import { useMemo, useSyncExternalStore, useEffect, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { repository, isDemoMode, simulator, currentSystemMode, type RuntimeMode } from '@/iot'
import { useAuth } from '@/providers/AuthProvider'
import {
  deriveDeviceStatus,
  summarizeCondition,
  worstCondition,
  type ConditionSummary,
} from '@/lib/safety'
import type {
  Alert,
  Condition,
  DashboardStats,
  Device,
  DeviceWithFacility,
  FacilityWithStats,
  OrganizationSettings,
  SensorReading,
} from '@/lib/types'
import { can, type Permission } from '@/lib/constants'

const FALLBACK_SETTINGS: OrganizationSettings = {
  defaultWarningAdc: 1800,
  defaultDangerAdc: 2600,
  staleAfterSeconds: 180,
  offlineAfterSeconds: 300,
  commandTimeoutSeconds: 30,
  dataRetentionDays: 90,
  timezone: 'UTC',
  safetyContactEmail: '',
}

export function useOrganization() {
  const { profile } = useAuth()
  const orgId = profile?.organizationId
  return useQuery({
    queryKey: ['organization', orgId],
    queryFn: () => repository.getOrganization(orgId!),
    enabled: Boolean(orgId),
    staleTime: 30_000,
  })
}

export function useFacilities() {
  const { profile } = useAuth()
  const orgId = profile?.organizationId
  return useQuery({
    queryKey: ['facilities', orgId],
    queryFn: () => repository.listFacilities(orgId!),
    enabled: Boolean(orgId),
  })
}

export function useDevices() {
  const { profile } = useAuth()
  const orgId = profile?.organizationId
  return useQuery({
    queryKey: ['devices', orgId],
    queryFn: () => repository.listDevices(orgId!),
    enabled: Boolean(orgId),
  })
}

export function useLatestReadings() {
  const { profile } = useAuth()
  const orgId = profile?.organizationId
  return useQuery({
    queryKey: ['latest-readings', orgId],
    queryFn: () => repository.latestReadings(orgId!),
    enabled: Boolean(orgId),
    refetchInterval: isDemoMode ? 12_000 : 30_000,
  })
}

export function useReadings(params: {
  deviceId?: string
  facilityId?: string
  from?: string
  to?: string
  limit?: number
  enabled?: boolean
  order?: 'asc' | 'desc'
}) {
  const { profile } = useAuth()
  const orgId = profile?.organizationId
  return useQuery({
    queryKey: [
      'readings',
      orgId,
      params.deviceId ?? 'all',
      params.facilityId ?? 'all',
      params.from ?? '',
      params.to ?? '',
      params.limit ?? 0,
      params.order ?? 'asc',
    ],
    queryFn: () =>
      repository.listReadings({
        organizationId: orgId!,
        deviceId: params.deviceId,
        facilityId: params.facilityId,
        from: params.from,
        to: params.to,
        limit: params.limit,
        order: params.order ?? 'asc',
      }),
    enabled: Boolean(orgId) && params.enabled !== false,
    refetchInterval: isDemoMode ? 20_000 : 60_000,
  })
}

export function useAlerts() {
  const { profile } = useAuth()
  const orgId = profile?.organizationId
  return useQuery({
    queryKey: ['alerts', orgId],
    queryFn: () => repository.listAlerts(orgId!),
    enabled: Boolean(orgId),
  })
}

export function useIncidents() {
  const { profile } = useAuth()
  const orgId = profile?.organizationId
  return useQuery({
    queryKey: ['incidents', orgId],
    queryFn: () => repository.listIncidents(orgId!),
    enabled: Boolean(orgId),
  })
}

export function useCommands(deviceId?: string) {
  const { profile } = useAuth()
  const orgId = profile?.organizationId
  return useQuery({
    queryKey: ['commands', orgId, deviceId ?? 'all'],
    queryFn: () => repository.listCommands(orgId!, deviceId),
    enabled: Boolean(orgId),
    refetchInterval: 8_000,
  })
}

export function useCommandLogs(commandId?: string) {
  const { profile } = useAuth()
  const orgId = profile?.organizationId
  return useQuery({
    queryKey: ['command-logs', orgId, commandId ?? 'all'],
    queryFn: () => repository.listCommandLogs(orgId!, commandId),
    enabled: Boolean(orgId) && Boolean(commandId),
  })
}

export function useHeartbeats(deviceId?: string, limit = 60) {
  const { profile } = useAuth()
  const orgId = profile?.organizationId
  return useQuery({
    queryKey: ['heartbeats', orgId, deviceId ?? 'all', limit],
    queryFn: () => repository.listHeartbeats(orgId!, deviceId, limit),
    enabled: Boolean(orgId),
    refetchInterval: isDemoMode ? 20_000 : 60_000,
  })
}

export function useActivity(limit = 30) {
  const { profile } = useAuth()
  const orgId = profile?.organizationId
  return useQuery({
    queryKey: ['activity', orgId, limit],
    queryFn: () => repository.listActivity(orgId!, limit),
    enabled: Boolean(orgId),
  })
}

export function useNotifications() {
  const { profile } = useAuth()
  const orgId = profile?.organizationId
  const userId = profile?.id
  return useQuery({
    queryKey: ['notifications', orgId, userId],
    queryFn: () => repository.listNotifications(orgId!, userId!),
    enabled: Boolean(orgId && userId),
    refetchInterval: 15_000,
  })
}

export function useNotificationPrefs() {
  const { profile } = useAuth()
  const orgId = profile?.organizationId
  const userId = profile?.id
  return useQuery({
    queryKey: ['notification-prefs', orgId, userId],
    queryFn: () => repository.getNotificationPreferences(orgId!, userId!),
    enabled: Boolean(orgId && userId),
  })
}

export function useMembers() {
  const { profile } = useAuth()
  const orgId = profile?.organizationId
  return useQuery({
    queryKey: ['members', orgId],
    queryFn: () => repository.listMembers(orgId!),
    enabled: Boolean(orgId),
  })
}

export function usePermissions() {
  const { profile } = useAuth()
  const role = profile?.role ?? null
  return {
    role,
    can: (permission: Permission) => can(role, permission),
    isViewer: role === 'VIEWER',
    isAdmin: role === 'ORG_ADMIN' || role === 'SUPER_ADMIN',
    isOperator: role === 'OPERATOR',
  }
}

export function useSimulatorSnapshot() {
  return useSyncExternalStore(
    simulator.subscribe,
    () => simulator.getState(),
    () => simulator.getState(),
  )
}

export function useSystemMode(): { mode: RuntimeMode; online: boolean } {
  const [online, setOnline] = useState(typeof navigator === 'undefined' ? true : navigator.onLine)
  useEffect(() => {
    const up = () => setOnline(true)
    const down = () => setOnline(false)
    window.addEventListener('online', up)
    window.addEventListener('offline', down)
    return () => {
      window.removeEventListener('online', up)
      window.removeEventListener('offline', down)
    }
  }, [])
  const mode = isDemoMode ? 'demo' : online ? currentSystemMode() : 'disconnected'
  return { mode, online }
}

export interface WorkspaceModel {
  settings: OrganizationSettings
  devices: DeviceWithFacility[]
  facilities: FacilityWithStats[]
  latestByDevice: Map<string, SensorReading>
  alerts: Alert[]
  activeAlerts: Alert[]
  condition: ConditionSummary
  incidents: import('@/lib/types').Incident[]
  stats: DashboardStats
  isLoading: boolean
  isError: boolean
  error: unknown
}

export function useWorkspace(): WorkspaceModel {
  const orgQ = useOrganization()
  const facilitiesQ = useFacilities()
  const devicesQ = useDevices()
  const latestQ = useLatestReadings()
  const alertsQ = useAlerts()
  const incidentsQ = useIncidents()
  const notificationsQ = useNotifications()

  const settings = orgQ.data?.settings ?? FALLBACK_SETTINGS

  return useMemo<WorkspaceModel>(() => {
    const rawDevices = devicesQ.data ?? []
    const facilities = facilitiesQ.data ?? []
    const latest = latestQ.data ?? []
    const alerts = alertsQ.data ?? []
    const incidents = incidentsQ.data ?? []
    const notifications = notificationsQ.data ?? []
    const latestByDevice = new Map(latest.map((r) => [r.deviceId, r]))
    const latestRecord = Object.fromEntries(latest.map((r) => [r.deviceId, r]))
    const facilityName = new Map(facilities.map((f) => [f.id, f.name]))

    const devices: DeviceWithFacility[] = rawDevices.map((device) => {
      const reading = latestByDevice.get(device.id) ?? null
      const status = deriveDeviceStatus(device, reading, settings)
      const active = alerts.filter((a) => a.deviceId === device.id && a.status !== 'resolved')
      return {
        ...device,
        status,
        facilityName: device.facilityId ? facilityName.get(device.facilityId) ?? null : null,
        latestReading: reading,
        activeAlerts: active.length,
        condition: reading?.status ?? (status === 'offline' ? 'warning' : 'unknown'),
      }
    })

    const condition = summarizeCondition(alerts, rawDevices, latestRecord, settings)

    const facilitiesWithStats: FacilityWithStats[] = facilities.map((facility) => {
      const facilityDevices = devices.filter((d) => d.facilityId === facility.id)
      const facilityAlerts = alerts.filter(
        (a) => a.facilityId === facility.id && a.status !== 'resolved',
      )
      const conditions = facilityDevices.map((d) => d.condition as Condition)
      const alertConditions: Condition[] = facilityAlerts.map((a) =>
        a.severity === 'critical' ? 'danger' : 'warning',
      )
      return {
        ...facility,
        deviceCount: facilityDevices.length,
        onlineCount: facilityDevices.filter((d) => d.status === 'online').length,
        activeAlerts: facilityAlerts.length,
        condition:
          facilityDevices.length === 0 && facilityAlerts.length === 0
            ? 'unknown'
            : worstCondition([...conditions, ...alertConditions]),
      }
    })

    const onlineDevices = devices.filter((d) => d.status === 'online')
    const offlineDevices = devices.filter((d) => d.status === 'offline')
    const averageReadings = onlineDevices
      .map((d) => d.latestReading)
      .filter((r): r is SensorReading => Boolean(r))
    const averageAdc =
      averageReadings.length > 0
        ? Math.round(averageReadings.reduce((sum, r) => sum + r.rawAdc, 0) / averageReadings.length)
        : null
    const averageVoltage =
      averageReadings.length > 0
        ? Number(
            (
              averageReadings.reduce((sum, r) => sum + r.voltage, 0) / averageReadings.length
            ).toFixed(3),
          )
        : null
    const lastUpdate =
      latest.length > 0
        ? latest.reduce((max, r) => (r.timestamp > max ? r.timestamp : max), latest[0].timestamp)
        : null

    const stats: DashboardStats = {
      totalDevices: devices.length,
      onlineDevices: onlineDevices.length,
      offlineDevices: offlineDevices.length,
      activeWarnings: alerts.filter(
        (a) => a.status !== 'resolved' && (a.severity === 'warning' || a.type === 'gas_warning'),
      ).length,
      criticalIncidents: incidents.filter((i) => i.status !== 'resolved' && i.severity === 'critical')
        .length,
      averageAdc,
      averageVoltage,
      condition: condition.condition,
      conditionReason: condition.reason,
      lastUpdate,
      unreadNotifications: notifications.filter((n) => !n.read).length,
    }

    return {
      settings,
      devices,
      facilities: facilitiesWithStats,
      latestByDevice,
      alerts,
      activeAlerts: alerts.filter((a) => a.status !== 'resolved'),
      condition,
      incidents,
      stats,
      isLoading:
        orgQ.isLoading ||
        facilitiesQ.isLoading ||
        devicesQ.isLoading ||
        latestQ.isLoading ||
        alertsQ.isLoading,
      isError: orgQ.isError || devicesQ.isError || alertsQ.isError,
      error: orgQ.error ?? devicesQ.error ?? alertsQ.error,
    }
  }, [
    devicesQ.data,
    facilitiesQ.data,
    latestQ.data,
    alertsQ.data,
    incidentsQ.data,
    notificationsQ.data,
    settings,
    orgQ.isLoading,
    facilitiesQ.isLoading,
    devicesQ.isLoading,
    latestQ.isLoading,
    alertsQ.isLoading,
    orgQ.isError,
    devicesQ.isError,
    alertsQ.isError,
    orgQ.error,
    devicesQ.error,
    alertsQ.error,
  ])
}

export function useDeviceModel(identifier: string | undefined) {
  const workspace = useWorkspace()
  const device = workspace.devices.find(
    (d) => d.id === identifier || d.deviceId.toLowerCase() === identifier?.toLowerCase(),
  )
  return { ...workspace, device }
}

export function useFacilityModel(identifier: string | undefined) {
  const workspace = useWorkspace()
  const facility = workspace.facilities.find((f) => f.id === identifier || f.code === identifier)
  return { ...workspace, facility }
}

export function useIncidentModel(identifier: string | undefined) {
  const workspace = useWorkspace()
  const incident = workspace.incidents.find(
    (entry) => entry.id === identifier || entry.reference.toLowerCase() === identifier?.toLowerCase(),
  )
  return { ...workspace, incident }
}

export function findDevice(devices: Device[], id: string | null | undefined) {
  if (!id) return null
  return devices.find((d) => d.id === id) ?? null
}
