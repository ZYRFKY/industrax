import type { LucideIcon } from 'lucide-react'
import {
  Activity,
  AlertTriangle,
  BarChart3,
  Bell,
  Building2,
  FileBarChart,
  FlaskConical,
  Gauge,
  History,
  LayoutDashboard,
  Settings,
  Users,
  Radio,
} from 'lucide-react'
import type { Permission } from './constants'

export interface NavItem {
  label: string
  to: string
  icon: LucideIcon
  end?: boolean
  permission?: Permission
  badge?: 'alerts'
}

export interface NavGroup {
  label: string
  items: NavItem[]
}

export const NAV_GROUPS: NavGroup[] = [
  {
    label: 'Operations',
    items: [
      { label: 'Overview', to: '/app', icon: LayoutDashboard, end: true },
      { label: 'Live Monitoring', to: '/app/monitoring', icon: Radio },
    ],
  },
  {
    label: 'Assets',
    items: [
      { label: 'Device Management', to: '/app/devices', icon: Gauge },
      { label: 'Facility Management', to: '/app/facilities', icon: Building2 },
    ],
  },
  {
    label: 'Safety',
    items: [
      { label: 'Alert Center', to: '/app/alerts', icon: AlertTriangle, badge: 'alerts' },
      { label: 'Event History', to: '/app/history', icon: History },
    ],
  },
  {
    label: 'Intelligence',
    items: [
      { label: 'Analytics', to: '/app/analytics', icon: BarChart3 },
      { label: 'Reports', to: '/app/reports', icon: FileBarChart },
    ],
  },
  {
    label: 'Administration',
    items: [
      { label: 'Team', to: '/app/team', icon: Users, permission: 'team.manage' },
      { label: 'Settings', to: '/app/settings', icon: Settings },
      { label: 'Notifications', to: '/app/settings/notifications', icon: Bell },
      { label: 'Demo Simulator', to: '/app/demo', icon: FlaskConical, permission: 'simulator.control' },
    ],
  },
]

export const PAGE_TITLES: Array<{ pattern: RegExp; title: string; group: string }> = [
  { pattern: /^\/app$/, title: 'Overview', group: 'Operations' },
  { pattern: /^\/app\/monitoring$/, title: 'Live Monitoring', group: 'Operations' },
  { pattern: /^\/app\/devices$/, title: 'Device Management', group: 'Assets' },
  { pattern: /^\/app\/devices\/[^/]+$/, title: 'Device Detail', group: 'Assets' },
  { pattern: /^\/app\/facilities$/, title: 'Facility Management', group: 'Assets' },
  { pattern: /^\/app\/facilities\/[^/]+$/, title: 'Facility Detail', group: 'Assets' },
  { pattern: /^\/app\/alerts$/, title: 'Alert Center', group: 'Safety' },
  { pattern: /^\/app\/incidents\/[^/]+$/, title: 'Incident Detail', group: 'Safety' },
  { pattern: /^\/app\/history$/, title: 'Event History', group: 'Safety' },
  { pattern: /^\/app\/analytics$/, title: 'Analytics & Reports', group: 'Intelligence' },
  { pattern: /^\/app\/reports$/, title: 'Reports', group: 'Intelligence' },
  { pattern: /^\/app\/team$/, title: 'Team Management', group: 'Administration' },
  { pattern: /^\/app\/profile$/, title: 'User Profile', group: 'Account' },
  { pattern: /^\/app\/settings$/, title: 'Application Settings', group: 'Administration' },
  { pattern: /^\/app\/settings\/notifications$/, title: 'Notification Settings', group: 'Administration' },
  { pattern: /^\/app\/demo$/, title: 'Demo Simulator', group: 'Administration' },
]

export function pageMeta(pathname: string) {
  return PAGE_TITLES.find((entry) => entry.pattern.test(pathname)) ?? { title: 'INDUSTRAX', group: 'Workspace' }
}

export const STATUS_ICON = Activity
