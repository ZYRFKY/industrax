import type { Role } from './types'

export const APP_NAME = 'INDUSTRAX'
export const APP_TAGLINE = 'Industrial gas monitoring & safety operations'

export const DEMO_ACCOUNTS = [
  {
    role: 'ORG_ADMIN' as Role,
    label: 'Organization Admin',
    name: 'Amara Okafor',
    email: 'admin@industrax.demo',
    password: 'Industrax!2026',
    description: 'Full control of the demo organization, devices, team and simulator.',
  },
  {
    role: 'OPERATOR' as Role,
    label: 'Operator',
    name: 'Daniel Reyes',
    email: 'operator@industrax.demo',
    password: 'Industrax!2026',
    description: 'Acknowledge alerts, review telemetry and issue approved commands.',
  },
  {
    role: 'VIEWER' as Role,
    label: 'Viewer',
    name: 'Priya Nair',
    email: 'viewer@industrax.demo',
    password: 'Industrax!2026',
    description: 'Read-only access to dashboards, analytics and reports.',
  },
  {
    role: 'SUPER_ADMIN' as Role,
    label: 'Super Admin',
    name: 'Platform Root',
    email: 'root@industrax.demo',
    password: 'Industrax!2026',
    description: 'Platform-level administration across organizations.',
  },
]

export const ROLE_LABEL: Record<Role, string> = {
  SUPER_ADMIN: 'Super Admin',
  ORG_ADMIN: 'Organization Admin',
  OPERATOR: 'Operator',
  VIEWER: 'Viewer',
}

export const ROLE_DESCRIPTION: Record<Role, string> = {
  SUPER_ADMIN: 'Platform administration, global configuration and support access.',
  ORG_ADMIN: 'Organization settings, facilities, devices, team and thresholds.',
  OPERATOR: 'Monitor devices, acknowledge alerts and run authorized commands.',
  VIEWER: 'Read-only access to monitoring, analytics and reports.',
}

export type Permission =
  | 'org.manage'
  | 'facility.manage'
  | 'device.manage'
  | 'device.command'
  | 'alert.acknowledge'
  | 'alert.resolve'
  | 'incident.manage'
  | 'team.manage'
  | 'threshold.manage'
  | 'simulator.control'
  | 'reports.generate'
  | 'settings.manage'

const PERMISSIONS: Record<Role, Permission[]> = {
  SUPER_ADMIN: [
    'org.manage',
    'facility.manage',
    'device.manage',
    'device.command',
    'alert.acknowledge',
    'alert.resolve',
    'incident.manage',
    'team.manage',
    'threshold.manage',
    'simulator.control',
    'reports.generate',
    'settings.manage',
  ],
  ORG_ADMIN: [
    'org.manage',
    'facility.manage',
    'device.manage',
    'device.command',
    'alert.acknowledge',
    'alert.resolve',
    'incident.manage',
    'team.manage',
    'threshold.manage',
    'simulator.control',
    'reports.generate',
    'settings.manage',
  ],
  OPERATOR: [
    'device.command',
    'alert.acknowledge',
    'alert.resolve',
    'incident.manage',
    'reports.generate',
  ],
  VIEWER: [],
}

export function can(role: Role | null | undefined, permission: Permission): boolean {
  if (!role) return false
  return PERMISSIONS[role]?.includes(permission) ?? false
}

export const DEFAULT_THRESHOLDS = {
  warningAdc: 1800,
  dangerAdc: 2600,
}

export const MQ2_SPEC = {
  sensorType: 'MQ-2',
  adcResolution: 4095,
  supplyVoltage: 3.3,
  channels: 'Broad-response combustible gas / smoke sensing element',
  limitations:
    'MQ-2 responds to multiple gases and smoke. It does not identify individual gases or provide accurate ppm without calibration against a reference instrument and controlled gas mixtures.',
}

export const FACILITY_TYPE_LABEL: Record<string, string> = {
  production: 'Production',
  chemical_storage: 'Chemical storage',
  warehouse: 'Warehouse',
  workshop: 'Workshop',
  utility: 'Utility room',
  other: 'Other',
}

export const ALERT_TYPE_LABEL: Record<string, string> = {
  gas_warning: 'Gas warning',
  gas_danger: 'Critical gas alert',
  device_offline: 'Device offline',
  device_recovered: 'Device recovered',
  stale_data: 'Stale telemetry',
  sensor_fault: 'Sensor fault',
  command_failed: 'Command failed',
  system: 'System',
}

export const COMMAND_DEFINITIONS: Record<string, import('./types').CommandDefinition> = {
  SET_AUX_FAN_STATE: {
    name: 'SET_AUX_FAN_STATE',
    label: 'Auxiliary fan',
    description:
      'Controls a non-safety auxiliary circulation fan. Local interlocks and safety ventilation are not controlled by this command.',
    values: ['ON', 'OFF'],
    requiresConfirmation: true,
    allowedRoles: ['ORG_ADMIN', 'SUPER_ADMIN', 'OPERATOR'],
    safetyClass: 'non_safety',
  },
  SET_STATUS_LED_STATE: {
    name: 'SET_STATUS_LED_STATE',
    label: 'Status indicator LED',
    description: 'Controls the non-safety enclosure status LED used for identification.',
    values: ['ON', 'OFF'],
    requiresConfirmation: false,
    allowedRoles: ['ORG_ADMIN', 'SUPER_ADMIN', 'OPERATOR'],
    safetyClass: 'non_safety',
  },
  REQUEST_SELF_TEST: {
    name: 'REQUEST_SELF_TEST',
    label: 'Diagnostic self-test',
    description:
      'Requests a non-actuating diagnostic cycle. The device reports results; alarms remain under local control.',
    values: ['RUN'],
    requiresConfirmation: false,
    allowedRoles: ['ORG_ADMIN', 'SUPER_ADMIN', 'OPERATOR'],
    safetyClass: 'diagnostic',
  },
  SET_SAMPLE_INTERVAL: {
    name: 'SET_SAMPLE_INTERVAL',
    label: 'Telemetry interval',
    description: 'Changes how frequently the device publishes readings. Minimum 5 seconds.',
    values: ['5', '10', '30', '60'],
    requiresConfirmation: false,
    allowedRoles: ['ORG_ADMIN', 'SUPER_ADMIN'],
    safetyClass: 'diagnostic',
  },
  REBOOT_DEVICE: {
    name: 'REBOOT_DEVICE',
    label: 'Reboot device',
    description:
      'Reboots the telemetry controller. Monitoring is interrupted briefly. Not a safety shutdown and never disables local alarm logic.',
    values: ['CONFIRM'],
    requiresConfirmation: true,
    allowedRoles: ['ORG_ADMIN', 'SUPER_ADMIN'],
    safetyClass: 'maintenance',
  },
}

export const COMMAND_STATUS_LABEL: Record<string, string> = {
  pending: 'Pending',
  sent: 'Sent',
  acknowledged: 'Acknowledged',
  executed: 'Executed',
  failed: 'Failed',
  timed_out: 'Timed out',
  cancelled: 'Cancelled',
}

export const DEMO_ORG_ID = 'org_industrax_demo'
