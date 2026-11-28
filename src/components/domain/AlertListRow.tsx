import { Link } from 'react-router-dom'
import { AlertTriangle, ArrowUpRight, ShieldAlert, WifiOff } from 'lucide-react'
import { AlertStatusBadge, SeverityBadge } from './StatusBadge'
import { fmtRelative } from '@/lib/format'
import type { Alert, Device } from '@/lib/types'
import { ALERT_TYPE_LABEL } from '@/lib/constants'
import { cn } from '@/lib/utils'
import { useLanguage } from '@/providers/LanguageProvider'

export function AlertListRow({
  alert,
  device,
  showStatus = true,
  dense = false,
}: {
  alert: Alert
  device?: Device | null
  showStatus?: boolean
  dense?: boolean
}) {
  const Icon = alert.type === 'gas_danger' || alert.severity === 'critical'
    ? ShieldAlert
    : alert.type === 'device_offline' || alert.type === 'stale_data'
      ? WifiOff
      : AlertTriangle
  const { t } = useLanguage()
  return (
    <Link
      to={`/app/alerts?alert=${alert.id}`}
      className={cn(
        'group flex items-start gap-3 border-b border-border/60 transition-colors last:border-0 hover:bg-white/[0.025]',
        dense ? 'px-3 py-2.5' : 'px-4 py-3.5',
      )}
    >
      <span
        className={cn(
          'mt-0.5 flex shrink-0 items-center justify-center rounded border',
          dense ? 'h-6 w-6' : 'h-7 w-7',
          alert.severity === 'critical'
            ? 'border-danger/30 bg-danger/10 text-danger'
            : alert.severity === 'warning'
              ? 'border-warn/30 bg-warn/10 text-warn'
              : 'border-border bg-white/[0.03] text-ink-muted',
        )}
      >
        <Icon className={dense ? 'h-3 w-3' : 'h-3.5 w-3.5'} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-start justify-between gap-2">
           <span className="line-clamp-1 text-xs font-medium text-ink group-hover:text-accent">{t(alert.title)}</span>
          <ArrowUpRight className="mt-0.5 h-3 w-3 shrink-0 text-ink-faint opacity-0 transition-opacity group-hover:opacity-100" />
        </span>
        <span className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[10px] text-ink-faint">
           <span className="uppercase tracking-label">{t(ALERT_TYPE_LABEL[alert.type] ?? alert.type)}</span>
          {device ? (
            <>
              <span className="text-border-strong">·</span>
               <span className="truncate">{t(device.name)}</span>
            </>
          ) : null}
          <span className="text-border-strong">·</span>
           <span className="font-mono">{t(fmtRelative(alert.createdAt))}</span>
        </span>
      </span>
      {showStatus ? (
        <span className="mt-0.5 flex shrink-0 flex-col items-end gap-1">
          <SeverityBadge severity={alert.severity} />
          <AlertStatusBadge status={alert.status} />
        </span>
      ) : null}
    </Link>
  )
}
