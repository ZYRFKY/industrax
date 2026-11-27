import { format, formatDistanceToNowStrict, isToday, isYesterday, parseISO } from 'date-fns'

export function toDate(value: string | Date): Date {
  return value instanceof Date ? value : parseISO(value)
}

export function fmtDateTime(value: string | Date | null | undefined): string {
  if (!value) return '—'
  return format(toDate(value), 'dd MMM yyyy, HH:mm:ss')
}

export function fmtShort(value: string | Date | null | undefined): string {
  if (!value) return '—'
  return format(toDate(value), 'dd MMM, HH:mm')
}

export function fmtTime(value: string | Date | null | undefined): string {
  if (!value) return '—'
  return format(toDate(value), 'HH:mm:ss')
}

export function fmtDate(value: string | Date | null | undefined): string {
  if (!value) return '—'
  return format(toDate(value), 'dd MMM yyyy')
}

export function fmtRelative(value: string | Date | null | undefined): string {
  if (!value) return 'never'
  const date = toDate(value)
  const diff = Date.now() - date.getTime()
  if (diff < 5_000) return 'just now'
  if (diff < 60_000) return `${Math.round(diff / 1000)}s ago`
  return `${formatDistanceToNowStrict(date)} ago`
}

export function fmtDayLabel(value: string | Date): string {
  const date = toDate(value)
  if (isToday(date)) return 'Today'
  if (isYesterday(date)) return 'Yesterday'
  return format(date, 'dd MMM')
}

export function fmtNumber(value: number | null | undefined, decimals = 0): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '—'
  return value.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })
}

export function fmtAdc(value: number | null | undefined): string {
  if (value === null || value === undefined) return '—'
  return `${Math.round(value).toLocaleString('en-US')}`
}

export function fmtVoltage(value: number | null | undefined): string {
  if (value === null || value === undefined) return '—'
  return `${value.toFixed(2)} V`
}

export function fmtPpm(value: number | null | undefined): string {
  if (value === null || value === undefined) return 'Not calibrated'
  return `${Math.round(value).toLocaleString('en-US')} ppm`
}

export function fmtDuration(seconds: number | null | undefined): string {
  if (seconds === null || seconds === undefined) return '—'
  if (seconds < 60) return `${Math.round(seconds)}s`
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ${Math.round(seconds % 60)}s`
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ${Math.floor((seconds % 3600) / 60)}m`
  return `${Math.floor(seconds / 86400)}d ${Math.floor((seconds % 86400) / 3600)}h`
}

export function ageSeconds(value: string | Date | null | undefined): number | null {
  if (!value) return null
  return Math.max(0, (Date.now() - toDate(value).getTime()) / 1000)
}
