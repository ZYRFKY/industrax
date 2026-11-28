import { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import {
  Database,
  Info,
  Lock,
  Mail,
  Save,
  Settings2,
  ShieldCheck,
  TimerReset,
} from 'lucide-react'
import { PageHeader } from '@/components/domain/PageHeader'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { FormField } from '@/components/forms/Fields'
import { useAuth } from '@/providers/AuthProvider'
import { useToast } from '@/providers/ToastProvider'
import { useOrganization, usePermissions, useSystemMode } from '@/hooks/useWorkspace'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { repository } from '@/iot'
import { recordActivity } from '@/lib/audit'
import type { OrganizationSettings } from '@/lib/types'
import { useLanguage } from '@/providers/LanguageProvider'

const schema = z
  .object({
    name: z.string().min(2, 'Organization name is required').max(100),
    defaultWarningAdc: z.coerce.number().int().min(50).max(4095),
    defaultDangerAdc: z.coerce.number().int().min(60).max(4095),
    staleAfterSeconds: z.coerce.number().int().min(15).max(86_400),
    offlineAfterSeconds: z.coerce.number().int().min(30).max(172_800),
    commandTimeoutSeconds: z.coerce.number().int().min(5).max(600),
    dataRetentionDays: z.coerce.number().int().min(1).max(3650),
    timezone: z.string().min(1).max(80),
    safetyContactEmail: z.union([z.string().email(), z.literal('')]),
  })
  .refine((values) => values.defaultDangerAdc > values.defaultWarningAdc, {
    path: ['defaultDangerAdc'],
    message: 'Danger ADC must be higher than warning ADC',
  })
  .refine((values) => values.offlineAfterSeconds > values.staleAfterSeconds, {
    path: ['offlineAfterSeconds'],
    message: 'Offline timeout must be longer than stale timeout',
  })

type FormValues = z.infer<typeof schema>

function toValues(name: string, settings: OrganizationSettings): FormValues {
  return {
    name,
    defaultWarningAdc: settings.defaultWarningAdc,
    defaultDangerAdc: settings.defaultDangerAdc,
    staleAfterSeconds: settings.staleAfterSeconds,
    offlineAfterSeconds: settings.offlineAfterSeconds,
    commandTimeoutSeconds: settings.commandTimeoutSeconds,
    dataRetentionDays: settings.dataRetentionDays,
    timezone: settings.timezone,
    safetyContactEmail: settings.safetyContactEmail,
  }
}

export default function SettingsPage() {
  const { t } = useLanguage()
  useDocumentTitle(t('Application settings'))
  const { profile } = useAuth()
  const { data: organization, isLoading } = useOrganization()
  const { can } = usePermissions()
  const { mode } = useSystemMode()
  const { toast } = useToast()
  const queryClient = useQueryClient()
  const editable = can('settings.manage')

  const {
    register,
    reset,
    handleSubmit,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: '',
      defaultWarningAdc: 1800,
      defaultDangerAdc: 2600,
      staleAfterSeconds: 180,
      offlineAfterSeconds: 300,
      commandTimeoutSeconds: 30,
      dataRetentionDays: 90,
      timezone: 'UTC',
      safetyContactEmail: '',
    },
  })

  useEffect(() => {
    if (organization) reset(toValues(organization.name, organization.settings))
  }, [organization, reset])

  const mutation = useMutation({
    mutationFn: async (values: FormValues) => {
      if (!organization || !profile) throw new Error('Organization is not loaded.')
      const settings: OrganizationSettings = {
        defaultWarningAdc: values.defaultWarningAdc,
        defaultDangerAdc: values.defaultDangerAdc,
        staleAfterSeconds: values.staleAfterSeconds,
        offlineAfterSeconds: values.offlineAfterSeconds,
        commandTimeoutSeconds: values.commandTimeoutSeconds,
        dataRetentionDays: values.dataRetentionDays,
        timezone: values.timezone,
        safetyContactEmail: values.safetyContactEmail,
      }
      const updated = await repository.updateOrganization(organization.id, {
        name: values.name.trim(),
        settings,
      })
      await recordActivity({
        organizationId: organization.id,
        actor: profile,
        category: 'system',
        message: 'Organization settings updated',
        detail: `Defaults ${settings.defaultWarningAdc}/${settings.defaultDangerAdc} ADC · stale ${settings.staleAfterSeconds}s · offline ${settings.offlineAfterSeconds}s.`,
      })
      return updated
    },
    onSuccess: (updated) => {
      reset(toValues(updated.name, updated.settings))
         toast({ title: t('Settings saved'), description: t('New defaults apply to future device evaluations and registrations.'), variant: 'success' })
      void queryClient.invalidateQueries({ queryKey: ['organization'] })
      void queryClient.invalidateQueries({ queryKey: ['activity'] })
    },
    onError: (error) =>
      toast({
         title: t('Unable to save settings'),
         description: error instanceof Error ? t(error.message) : t('Unexpected error.'),
        variant: 'danger',
      }),
  })

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="Administration"
        title="Application settings"
        description="Organization defaults, telemetry freshness rules and operational contacts. Device-specific thresholds remain independently configurable."
        actions={
          <Badge variant={mode === 'demo' ? 'warning' : mode === 'live' ? 'safe' : 'danger'}>
            {mode === 'demo' ? 'DEMO workspace' : mode === 'live' ? 'LIVE workspace' : 'DISCONNECTED'}
          </Badge>
        }
      />

       {isLoading ? <p className="py-12 text-center text-xs text-ink-faint">{t('Loading organization settings…')}</p> : null}

      <form onSubmit={handleSubmit((values) => mutation.mutate(values))} className="space-y-4" noValidate>
        <Card>
          <CardHeader>
            <CardTitle>Organization identity</CardTitle>
               <p className="mt-1 text-2xs text-ink-faint">{t('Shown in the workspace shell, reports and notification context.')}</p>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <FormField label="Organization name" htmlFor="org-name" error={errors.name?.message}>
              <Input id="org-name" disabled={!editable} {...register('name')} />
            </FormField>
            <div className="rounded border border-border bg-surface-deep/35 p-3">
               <p className="label-caps">{t('Plan')}</p>
              <p className="mt-1 text-xs font-medium text-ink">{organization?.plan ?? '—'}</p>
               <p className="mt-1 text-[10px] text-ink-faint">{t('Plan changes are handled by platform administration.')}</p>
            </div>
            <FormField label="Timezone" htmlFor="timezone" hint="IANA name, e.g. Europe/Stockholm" error={errors.timezone?.message}>
              <Input id="timezone" disabled={!editable} {...register('timezone')} />
            </FormField>
            <FormField label="Safety contact email" htmlFor="safety-email" hint="Optional notification destination" error={errors.safetyContactEmail?.message}>
              <div className="relative">
                <Mail className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-faint" />
                <Input id="safety-email" type="email" className="pl-8" disabled={!editable} {...register('safetyContactEmail')} />
              </div>
            </FormField>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-start gap-2">
              <Settings2 className="mt-0.5 h-4 w-4 text-accent" />
              <div>
                <CardTitle>Monitoring defaults</CardTitle>
                 <p className="mt-1 text-2xs text-ink-faint">{t('Raw ADC and freshness defaults used when a device has no more specific configuration.')}</p>
              </div>
            </div>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <FormField label="Default warning ADC" htmlFor="warning-adc" error={errors.defaultWarningAdc?.message}>
              <Input id="warning-adc" type="number" min={50} max={4095} disabled={!editable} {...register('defaultWarningAdc')} />
            </FormField>
            <FormField label="Default danger ADC" htmlFor="danger-adc" error={errors.defaultDangerAdc?.message}>
              <Input id="danger-adc" type="number" min={60} max={4095} disabled={!editable} {...register('defaultDangerAdc')} />
            </FormField>
            <FormField label="Stale after (seconds)" htmlFor="stale-seconds" error={errors.staleAfterSeconds?.message}>
              <Input id="stale-seconds" type="number" min={15} disabled={!editable} {...register('staleAfterSeconds')} />
            </FormField>
            <FormField label="Offline after (seconds)" htmlFor="offline-seconds" error={errors.offlineAfterSeconds?.message}>
              <Input id="offline-seconds" type="number" min={30} disabled={!editable} {...register('offlineAfterSeconds')} />
            </FormField>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-start gap-2">
              <TimerReset className="mt-0.5 h-4 w-4 text-accent" />
              <div>
                <CardTitle>Commands and retention</CardTitle>
                 <p className="mt-1 text-2xs text-ink-faint">{t('Operational timeouts and the high-frequency telemetry retention window.')}</p>
              </div>
            </div>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <FormField label="Command timeout (seconds)" htmlFor="command-timeout" error={errors.commandTimeoutSeconds?.message}>
              <Input id="command-timeout" type="number" min={5} max={600} disabled={!editable} {...register('commandTimeoutSeconds')} />
            </FormField>
            <FormField label="Data retention (days)" htmlFor="retention-days" error={errors.dataRetentionDays?.message}>
              <Input id="retention-days" type="number" min={1} max={3650} disabled={!editable} {...register('dataRetentionDays')} />
            </FormField>
          </CardContent>
        </Card>

        <div className="grid gap-4 lg:grid-cols-3">
          <Card>
            <CardContent className="flex items-start gap-2 p-4">
              <Database className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
              <div>
                 <p className="text-xs font-medium text-ink">{t('Data isolation')}</p>
                 <p className="mt-1 text-[10px] leading-relaxed text-ink-faint">{t('Every operational record is scoped to an organization. Live mode applies RLS policies on every table.')}</p>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="flex items-start gap-2 p-4">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-safe" />
              <div>
                 <p className="text-xs font-medium text-ink">{t('Local safety boundary')}</p>
                 <p className="mt-1 text-[10px] leading-relaxed text-ink-faint">{t('Cloud settings never disable device-local alarm, relay or interlock logic.')}</p>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="flex items-start gap-2 p-4">
              <Lock className="mt-0.5 h-4 w-4 shrink-0 text-warn" />
              <div>
                 <p className="text-xs font-medium text-ink">{t('Admin-only changes')}</p>
                 <p className="mt-1 text-[10px] leading-relaxed text-ink-faint">{editable ? t('You can update these organization defaults.') : t('Only organization administrators can update these defaults.')}</p>
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="flex items-center justify-between gap-3">
          <p className="flex items-center gap-1.5 text-[10px] text-ink-faint">
             <Info className="h-3 w-3" /> {t('Device thresholds override these defaults after registration.')}
          </p>
          {editable ? (
            <Button type="submit" disabled={mutation.isPending || !organization}>
               <Save /> {mutation.isPending ? t('Saving…') : t('Save settings')}
            </Button>
          ) : null}
        </div>
      </form>
    </div>
  )
}
