import { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { FlaskConical, Info } from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { FormField } from '@/components/forms/Fields'
import { useAuth } from '@/providers/AuthProvider'
import { useToast } from '@/providers/ToastProvider'
import { useLanguage } from '@/providers/LanguageProvider'
import { repository } from '@/iot'
import { recordActivity } from '@/lib/audit'
import type { Device } from '@/lib/types'

const schema = z
  .object({
    cleanAirAdc: z.coerce
      .number({ invalid_type_error: 'Enter the clean-air ADC value' })
      .int()
      .min(1, 'Must be above 0')
      .max(4095, 'Maximum is 4095 ADC'),
    referenceAdc: z.coerce
      .number({ invalid_type_error: 'Enter the reference ADC value' })
      .int()
      .min(1)
      .max(4095),
    referencePpm: z.coerce
      .number({ invalid_type_error: 'Enter the reference concentration' })
      .min(1, 'Must be above 0')
      .max(100_000),
    notes: z.string().max(500).optional(),
  })
  .refine((values) => values.referenceAdc > values.cleanAirAdc, {
    path: ['referenceAdc'],
    message: 'Reference ADC must be higher than the clean-air ADC',
  })

type FormValues = z.infer<typeof schema>

const DEFAULTS: FormValues = {
  cleanAirAdc: 800,
  referenceAdc: 2400,
  referencePpm: 1000,
  notes: '',
}

export function CalibrationDialog({
  open,
  onOpenChange,
  device,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  device: Device | null
}) {
  const { profile } = useAuth()
  const { toast } = useToast()
  const { t } = useLanguage()
  const queryClient = useQueryClient()

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<FormValues>({ resolver: zodResolver(schema), defaultValues: DEFAULTS })

  useEffect(() => {
    if (!open) return
    reset({
      cleanAirAdc: device?.calibration.cleanAirAdc ?? DEFAULTS.cleanAirAdc,
      referenceAdc: device?.calibration.referenceAdc ?? DEFAULTS.referenceAdc,
      referencePpm: device?.calibration.referencePpm ?? DEFAULTS.referencePpm,
      notes: device?.calibration.notes ?? '',
    })
  }, [device, open, reset])

  const mutation = useMutation({
    mutationFn: async (values: FormValues) => {
      if (!device || !profile?.organizationId) throw new Error('No device selected.')
      const slope = values.referencePpm / (values.referenceAdc - values.cleanAirAdc)
      const updated = await repository.updateDevice(device.id, {
        calibration: {
          status: 'calibrated',
          cleanAirAdc: values.cleanAirAdc,
          referenceAdc: values.referenceAdc,
          referencePpm: values.referencePpm,
          slope,
          calibratedAt: new Date().toISOString(),
          calibratedBy: profile.fullName,
          notes: values.notes?.trim() || null,
        },
      })
      await recordActivity({
        organizationId: profile.organizationId,
        actor: profile,
        category: 'device',
        message: `Calibration recorded — ${updated.name}`,
        detail: `Clean air ${values.cleanAirAdc} ADC · reference ${values.referenceAdc} ADC @ ${values.referencePpm} ppm. Estimates are indicative only.`,
        severity: 'info',
      })
      return updated
    },
    onSuccess: () => {
      toast({
         title: t('Calibration recorded'),
         description: t('ppm estimates are now enabled for this device using the recorded linear approximation. Validate before relying on them.'),
        variant: 'success',
      })
      void queryClient.invalidateQueries({ queryKey: ['devices'] })
      void queryClient.invalidateQueries({ queryKey: ['latest-readings'] })
      onOpenChange(false)
    },
    onError: (error) =>
      toast({
         title: t('Unable to record calibration'),
         description: error instanceof Error ? t(error.message) : t('Unexpected error.'),
        variant: 'danger',
      }),
  })

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <div className="flex items-start gap-3">
            <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded border border-accent/25 bg-accent/10 text-accent">
              <FlaskConical className="h-4 w-4" />
            </span>
            <div>
              <DialogTitle>Record calibration</DialogTitle>
              <DialogDescription>
                 {device ? `${t(device.name)} · ${device.deviceId}` : t('Select a device first.')}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <form onSubmit={handleSubmit((values) => mutation.mutate(values))} className="space-y-4" noValidate>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Clean-air ADC" htmlFor="cleanAirAdc" error={errors.cleanAirAdc?.message}>
              <Input id="cleanAirAdc" type="number" min={1} max={4095} {...register('cleanAirAdc')} />
            </FormField>
            <FormField label="Reference ADC" htmlFor="referenceAdc" error={errors.referenceAdc?.message}>
              <Input id="referenceAdc" type="number" min={1} max={4095} {...register('referenceAdc')} />
            </FormField>
          </div>

          <FormField
            label="Reference concentration (ppm)"
            htmlFor="referencePpm"
            hint="Known test gas"
            error={errors.referencePpm?.message}
          >
            <Input id="referencePpm" type="number" min={1} max={100000} {...register('referencePpm')} />
          </FormField>

          <FormField label="Calibration notes" htmlFor="calibrationNotes" error={errors.notes?.message}>
            <Textarea
              id="calibrationNotes"
              rows={3}
               placeholder={t('Reference instrument, gas mixture, environmental conditions, operator.')}
              {...register('notes')}
            />
          </FormField>

          <div className="flex items-start gap-2 rounded border border-warn/25 bg-warn/[0.06] p-3">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-warn" />
            <p className="text-[10px] leading-relaxed text-ink-faint">
               {t('A single-point linear approximation does not identify gas species. The MQ-2 responds broadly to combustible gases and smoke. Recalibrate when the sensor, enclosure or environment changes.')}
            </p>
          </div>

          <DialogFooter>
            <Button type="button" variant="secondary" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={mutation.isPending || !device}>
              {mutation.isPending ? 'Recording…' : 'Record calibration'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
