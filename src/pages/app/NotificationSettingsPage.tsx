import { useEffect, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import {
  Bell,
  BellOff,
  Check,
  Clock3,
  Mail,
  Save,
  ShieldAlert,
  SlidersHorizontal,
} from 'lucide-react'
import { PageHeader } from '@/components/domain/PageHeader'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { useAuth } from '@/providers/AuthProvider'
import { useToast } from '@/providers/ToastProvider'
import { useNotificationPrefs } from '@/hooks/useWorkspace'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { repository } from '@/iot'
import { recordActivity } from '@/lib/audit'
import type { NotificationCategory, NotificationPreferences } from '@/lib/types'
import { useLanguage } from '@/providers/LanguageProvider'

const CATEGORY_META: Array<{ key: NotificationCategory; label: string; detail: string; critical?: boolean }> = [
  { key: 'gas_warning', label: 'Gas warning', detail: 'Warning threshold events requiring operator review.' },
  { key: 'gas_danger', label: 'Critical gas alert', detail: 'Danger threshold events and critical incidents.', critical: true },
  { key: 'device_offline', label: 'Device offline', detail: 'Heartbeat loss beyond the organization offline limit.' },
  { key: 'device_recovered', label: 'Device recovered', detail: 'A device returns after an offline condition.' },
  { key: 'command', label: 'Command execution', detail: 'Command acknowledgment, execution, failure and timeout updates.' },
  { key: 'system', label: 'System events', detail: 'Configuration and platform events.' },
]

const DEFAULT_PREFS = (organizationId: string, userId: string): NotificationPreferences => ({
  organizationId,
  userId,
  inApp: true,
  email: false,
  categories: {
    gas_warning: true,
    gas_danger: true,
    device_offline: true,
    device_recovered: true,
    command: true,
    system: false,
  },
  quietHoursEnabled: false,
  quietHoursStart: '22:00',
  quietHoursEnd: '06:00',
  digest: 'instant',
})

export default function NotificationSettingsPage() {
  const { t } = useLanguage()
  useDocumentTitle(t('Notification settings'))
  const { profile } = useAuth()
  const { data: remotePrefs, isLoading } = useNotificationPrefs()
  const { toast } = useToast()
  const queryClient = useQueryClient()
  const [prefs, setPrefs] = useState<NotificationPreferences | null>(null)

  useEffect(() => {
    if (!profile) return
    setPrefs(remotePrefs ?? DEFAULT_PREFS(profile.organizationId ?? '', profile.id))
  }, [remotePrefs, profile])

  const mutation = useMutation({
    mutationFn: async () => {
       if (!prefs || !profile?.organizationId) throw new Error(t('Notification settings are not loaded.'))
      const updated = await repository.updateNotificationPreferences(prefs)
      await recordActivity({
        organizationId: profile.organizationId,
        actor: profile,
        category: 'system',
        message: 'Notification preferences updated',
        detail: `${updated.email ? 'Email' : 'In-app only'} delivery · ${updated.digest} digest.`,
      })
      return updated
    },
    onSuccess: (updated) => {
      setPrefs(updated)
       toast({ title: t('Notification preferences saved'), description: t('New alert deliveries use these settings.'), variant: 'success' })
      void queryClient.invalidateQueries({ queryKey: ['notification-prefs'] })
      void queryClient.invalidateQueries({ queryKey: ['activity'] })
    },
    onError: (error) =>
      toast({
         title: t('Unable to save notification settings'),
         description: error instanceof Error ? t(error.message) : t('Unexpected error.'),
        variant: 'danger',
      }),
  })

  const update = <K extends keyof NotificationPreferences>(key: K, value: NotificationPreferences[K]) => {
    setPrefs((current) => (current ? { ...current, [key]: value } : current))
  }

  if (!prefs || isLoading) {
    return <p className="py-20 text-center text-xs text-ink-faint">{t('Loading notification preferences…')}</p>
  }

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="Administration"
        title="Notification settings"
        description="Choose how alert and system events reach you. Critical gas alerts remain visible in the application regardless of email preferences."
        actions={<Badge variant={prefs.inApp ? 'safe' : 'muted'}>{prefs.inApp ? 'In-app enabled' : 'In-app muted'}</Badge>}
      />

      <Card>
        <CardHeader>
          <div className="flex items-start gap-2">
            <SlidersHorizontal className="mt-0.5 h-4 w-4 text-accent" />
            <div>
              <CardTitle>Delivery channels</CardTitle>
               <p className="mt-1 text-2xs text-ink-faint">{t('Email delivery is server-side in live mode and is not sent from the browser.')}</p>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex items-center justify-between gap-3 rounded border border-border bg-surface-deep/35 p-3">
            <div className="flex items-center gap-2.5">
              <Bell className="h-4 w-4 text-accent" />
              <div>
                 <p className="text-xs font-medium text-ink">{t('In-app notifications')}</p>
                 <p className="mt-0.5 text-[10px] text-ink-faint">{t('Notification center and critical desktop alerts.')}</p>
              </div>
            </div>
             <Switch checked={prefs.inApp} onCheckedChange={(checked) => update('inApp', checked)} aria-label={t('Enable in-app notifications')} />
          </div>
          <div className="flex items-center justify-between gap-3 rounded border border-border bg-surface-deep/35 p-3">
            <div className="flex items-center gap-2.5">
              <Mail className="h-4 w-4 text-ink-faint" />
              <div>
                 <p className="text-xs font-medium text-ink">{t('Email notifications')}</p>
                 <p className="mt-0.5 text-[10px] text-ink-faint">{t('Delivered to your verified account email through a server-side provider.')}</p>
              </div>
            </div>
             <Switch checked={prefs.email} onCheckedChange={(checked) => update('email', checked)} aria-label={t('Enable email notifications')} />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <Label htmlFor="digest">Email delivery cadence</Label>
              <Select value={prefs.digest} onValueChange={(value) => update('digest', value as NotificationPreferences['digest'])}>
                <SelectTrigger id="digest" className="mt-1.5">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="instant">Instant</SelectItem>
                  <SelectItem value="hourly">Hourly digest</SelectItem>
                  <SelectItem value="daily">Daily digest</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="flex items-end">
              <div className="flex w-full items-start gap-2 rounded border border-border bg-surface-deep/40 p-3">
                <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-warn" />
                 <p className="text-[10px] leading-relaxed text-ink-faint">{t('Email is an additional channel; it never replaces local alarms or the in-app alert record.')}</p>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Event categories</CardTitle>
           <p className="mt-1 text-2xs text-ink-faint">{t('Categories apply to both enabled delivery channels.')}</p>
        </CardHeader>
        <CardContent className="divide-y divide-border/60 p-0">
          {CATEGORY_META.map((entry) => (
            <div key={entry.key} className="flex items-center justify-between gap-3 px-5 py-3.5">
              <div className="flex min-w-0 items-start gap-2.5">
                {entry.critical ? <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-danger" /> : <Bell className="mt-0.5 h-4 w-4 shrink-0 text-ink-faint" />}
                <div className="min-w-0">
                   <p className="text-xs font-medium text-ink">{t(entry.label)}</p>
                   <p className="mt-0.5 text-[10px] leading-relaxed text-ink-faint">{t(entry.detail)}</p>
                </div>
              </div>
              <Switch
                checked={prefs.categories[entry.key]}
                onCheckedChange={(checked) => update('categories', { ...prefs.categories, [entry.key]: checked })}
                 aria-label={t('Enable {{label}} notifications', { label: t(entry.label) })}
              />
            </div>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <div className="flex items-start gap-2">
            <Clock3 className="mt-0.5 h-4 w-4 text-accent" />
            <div>
              <CardTitle>Quiet hours</CardTitle>
               <p className="mt-1 text-2xs text-ink-faint">{t('Quiet hours affect optional notification delivery, not device-local safety response.')}</p>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex items-center justify-between gap-3 rounded border border-border bg-surface-deep/35 p-3">
            <div className="flex items-center gap-2.5">
              {prefs.quietHoursEnabled ? <BellOff className="h-4 w-4 text-warn" /> : <Bell className="h-4 w-4 text-ink-faint" />}
              <div>
                 <p className="text-xs font-medium text-ink">{t('Enable quiet hours')}</p>
                 <p className="mt-0.5 text-[10px] text-ink-faint">{t('Critical event records are still created immediately.')}</p>
              </div>
            </div>
             <Switch checked={prefs.quietHoursEnabled} onCheckedChange={(checked) => update('quietHoursEnabled', checked)} aria-label={t('Enable quiet hours')} />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <Label htmlFor="quiet-start">Start</Label>
              <Input id="quiet-start" type="time" className="mt-1.5" value={prefs.quietHoursStart} onChange={(event) => update('quietHoursStart', event.target.value)} />
            </div>
            <div>
              <Label htmlFor="quiet-end">End</Label>
              <Input id="quiet-end" type="time" className="mt-1.5" value={prefs.quietHoursEnd} onChange={(event) => update('quietHoursEnd', event.target.value)} />
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="flex items-center justify-end">
        <Button onClick={() => mutation.mutate()} disabled={mutation.isPending}>
           <Save /> {mutation.isPending ? t('Saving…') : t('Save preferences')}
        </Button>
      </div>
    </div>
  )
}
