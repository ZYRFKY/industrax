import { Link } from 'react-router-dom'
import { ArrowUpRight, MapPin } from 'lucide-react'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { ConditionBadge, DeviceStatusBadge, SourceBadge } from './StatusBadge'
import { fmtAdc, fmtRelative } from '@/lib/format'
import type { DeviceWithFacility } from '@/lib/types'
import { cn } from '@/lib/utils'

export function DeviceTable({
  devices,
  compact = false,
  emptyMessage = 'No devices registered.',
}: {
  devices: DeviceWithFacility[]
  compact?: boolean
  emptyMessage?: string
}) {
  if (devices.length === 0) {
    return <p className="px-3 py-8 text-center text-xs text-ink-faint">{emptyMessage}</p>
  }
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Device</TableHead>
          {!compact ? <TableHead className="hidden md:table-cell">Facility</TableHead> : null}
          <TableHead>Connection</TableHead>
          <TableHead className="hidden sm:table-cell">Last heartbeat</TableHead>
          <TableHead>Raw ADC</TableHead>
          <TableHead>Gas state</TableHead>
          <TableHead className="w-8" />
        </TableRow>
      </TableHeader>
      <TableBody>
        {devices.map((device) => (
          <TableRow key={device.id} className="group">
            <TableCell>
              <Link to={`/app/devices/${device.id}`} className="block min-w-0">
                <span className="flex items-center gap-1.5">
                  <span className="truncate text-xs font-medium text-ink group-hover:text-accent">
                    {device.name}
                  </span>
                  {device.latestReading?.source === 'demo' ? <SourceBadge source="demo" /> : null}
                </span>
                <span className="mt-0.5 flex items-center gap-1 font-mono text-[10px] text-ink-faint">
                  {device.deviceId}
                  {!compact ? (
                    <>
                      <span className="text-border-strong">·</span>
                      <MapPin className="h-2.5 w-2.5" />
                      <span className="truncate">{device.location || 'Unassigned location'}</span>
                    </>
                  ) : null}
                </span>
              </Link>
            </TableCell>
            {!compact ? (
              <TableCell className="hidden md:table-cell">
                <span className="text-xs text-ink-muted">{device.facilityName ?? 'Unassigned'}</span>
              </TableCell>
            ) : null}
            <TableCell>
              <DeviceStatusBadge status={device.status} />
            </TableCell>
            <TableCell className="hidden sm:table-cell">
              <span className="font-mono text-[10px] text-ink-muted">{fmtRelative(device.lastHeartbeat)}</span>
            </TableCell>
            <TableCell>
              <span
                className={cn(
                  'font-mono text-xs font-medium',
                  device.latestReading?.status === 'danger' && 'text-danger',
                  device.latestReading?.status === 'warning' && 'text-warn',
                  device.latestReading?.status === 'safe' && 'text-ink',
                  !device.latestReading && 'text-ink-faint',
                )}
              >
                {fmtAdc(device.latestReading?.rawAdc ?? null)}
              </span>
              {device.latestReading?.calibrationStatus !== 'calibrated' ? (
                <span className="ml-1 text-[9px] uppercase tracking-label text-ink-faint">raw</span>
              ) : null}
            </TableCell>
            <TableCell>
              <ConditionBadge condition={device.condition} />
            </TableCell>
            <TableCell>
              <Link
                to={`/app/devices/${device.id}`}
                aria-label={`Open ${device.name}`}
                className="flex h-6 w-6 items-center justify-center rounded text-ink-faint transition-colors hover:bg-white/5 hover:text-accent"
              >
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}
