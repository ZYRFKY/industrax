import { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Cpu, Info } from 'lucide-react'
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { FormField } from '@/components/forms/Fields'
import { useAuth } from '@/providers/AuthProvider'
import { useToast } from '@/providers/ToastProvider'
import { useLanguage } from '@/providers/LanguageProvider'
import { repository } from '@/iot'
import { recordActivity } from '@/lib/audit'
import type { Device, Facility } from '@/lib/types'

const schema = z
  .object({
    deviceId: z
      .string()
      .min(3, 'Hardware ID is required')
      .max(48)
      .regex(/^[A-Za-z0-9-_]+$/, 'Use letters, numbers, hyphen or underscore'),
    name: z.string().min(2, 'Device name is required').max(80),
    facilityId: z.string().optional(),
    hardwareType: z.string().min(2, 'Hardware type is required').max(80),
    sensorType: z.string().min(1, 'Sensor type is required').max(40),
    location: z.string().max(120).optional(),
    description: z.string().max(600).optional(),
    firmwareVersion: z.string().max(40).optional(),
    installationDate: z.string().min(1, 'Installation date is required'),
    warningAdc: z.coerce
      .number({ invalid_type_error: 'Enter a warning threshold' })
      .int('Whole ADC values only')
      .min(50, 'Must be at least 50 ADC')
      .max(4095, 'Maximum is 4095 ADC'),
    dangerAdc: z.coerce
      .number({ invalid_type_error: 'Enter a danger threshold' })
      .int('Whole ADC values only')
      .min(60, 'Must be at least 60 ADC')
      .max(4095, 'Maximum is 4095 ADC'),
  })
  .refine((values) => values.dangerAdc > values.warningAdc, {
    path: ['dangerAdc'],
    message: 'Danger threshold must be higher than the warning threshold',
  })

type FormValues = z.infer<typeof schema>

const DEFAULTS: FormValues = {
  deviceId: '',
  name: '',
  facilityId: '',
  hardwareType: 'ESP32-WROOM-32',
  sensorType: 'MQ-2',
  location: '',
  description: '',
  firmwareVersion: '1.4.2',
  installationDate: new Date().toISOString().slice(0, 10),
  warningAdc: 1800,
  dangerAdc: 2600,
}

export function DeviceFormDialog({
  open,
  onOpenChange,
  device,
  facilities,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  device?: Device | null
  facilities: Facility[]
}) {
  const { profile } = useAuth()
  const { toast } = useToast()
  const { t } = useLanguage()
  const queryClient = useQueryClient()
  const editing = Boolean(device)

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    watch,
    formState: { errors },
  } = useForm<FormValues>({ resolver: zodResolver(schema), defaultValues: DEFAULTS })

  useEffect(() => {
    if (!open) return
    if (device) {
      reset({
        deviceId: device.deviceId,
        name: device.name,
        facilityId: device.facilityId ?? '',
        hardwareType: device.hardwareType,
        sensorType: device.sensorType,
        location: device.location,
        description: device.description,
        firmwareVersion: device.firmwareVersion,
        installationDate: device.installationDate.slice(0, 10),
        warningAdc: device.thresholds.warningAdc,
        dangerAdc: device.thresholds.dangerAdc,
      })
    } else {
      reset(DEFAULTS)
    }
  }, [device, open, reset])

  const mutation = useMutation({
    mutationFn: async (values: FormValues) => {
      if (!profile?.organizationId) throw new Error('No organization is associated with this session.')
      if (device) {
        const updated = await repository.updateDevice(device.id, {
          name: values.name,
          facilityId: values.facilityId || null,
          hardwareType: values.hardwareType,
          sensorType: values.sensorType,
          location: values.location ?? '',
          description: values.description ?? '',
          firmwareVersion: values.firmwareVersion ?? device.firmwareVersion,
          installationDate: values.installationDate,
          thresholds: {
            ...device.thresholds,
            warningAdc: values.warningAdc,
            dangerAdc: values.dangerAdc,
          },
        })
        await recordActivity({
          organizationId: profile.organizationId,
          actor: profile,
          category: 'device',
          message: `Device updated — ${updated.name}`,
          detail: `Thresholds ${values.warningAdc}/${values.dangerAdc} ADC. Configuration change recorded.`,
        })
        return updated
      }
      const created = await repository.createDevice(profile.organizationId, {
        deviceId: values.deviceId.trim().toUpperCase(),
        name: values.name,
        facilityId: values.facilityId ?? '',
        hardwareType: values.hardwareType,
        sensorType: values.sensorType,
        location: values.location ?? '',
        description: values.description ?? '',
        firmwareVersion: values.firmwareVersion ?? '1.4.2',
        installationDate: values.installationDate,
        warningAdc: values.warningAdc,
        dangerAdc: values.dangerAdc,
      })
      await recordActivity({
        organizationId: profile.organizationId,
        actor: profile,
        category: 'device',
        message: `Device registered — ${created.name}`,
        detail: `${created.deviceId} added. Awaiting first heartbeat before it is treated as online.`,
      })
      return created
    },
    onSuccess: (result) => {
      toast({
         title: editing ? t('Device configuration saved') : t('Device registered'),
         description: editing
           ? t('Threshold and assignment changes are recorded in the audit trail.')
           : t('{{deviceId}} is registered. It will appear online after the first heartbeat.', { deviceId: result.deviceId }),
        variant: 'success',
      })
      void queryClient.invalidateQueries({ queryKey: ['devices'] })
      void queryClient.invalidateQueries({ queryKey: ['facilities'] })
      onOpenChange(false)
    },
    onError: (error) => {
      toast({
         title: t('Unable to save device'),
         description: error instanceof Error ? t(error.message) : t('Unexpected error.'),
        variant: 'danger',
      })
    },
  })

  const facilityId = watch('facilityId')

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="lg">
        <DialogHeader>
          <div className="flex items-start gap-3">
            <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded border border-accent/25 bg-accent/10 text-accent">
              <Cpu className="h-4 w-4" />
            </span>
            <div>
              <DialogTitle>{editing ? 'Device configuration' : 'Register device'}</DialogTitle>
              <DialogDescription>
                {editing
                   ? t('Update assignment, hardware metadata and sensor-specific thresholds. The hardware ID is immutable.')
                   : t('Add an ESP32 + MQ-2 node. It remains offline until a valid heartbeat and telemetry arrive.')}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <form onSubmit={handleSubmit((values) => mutation.mutate(values))} className="space-y-4" noValidate>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField
              label="Hardware ID"
              htmlFor="deviceId"
              hint={editing ? 'Immutable' : 'e.g. INDX-ESP32-006'}
              error={errors.deviceId?.message}
            >
              <Input
                id="deviceId"
                placeholder="INDX-ESP32-006"
                disabled={editing}
                className="font-mono uppercase"
                {...register('deviceId')}
              />
            </FormField>
            <FormField label="Display name" htmlFor="deviceName" error={errors.name?.message}>
               <Input id="deviceName" placeholder={t('Loading Bay Gas Monitor')} {...register('name')} />
            </FormField>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Facility" htmlFor="facilityId" error={errors.facilityId?.message}>
              <Select
                value={facilityId || 'unassigned'}
                onValueChange={(value) => setValue('facilityId', value === 'unassigned' ? '' : value)}
              >
                <SelectTrigger id="facilityId">
                   <SelectValue placeholder={t('Select facility')} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="unassigned">Unassigned</SelectItem>
                  {facilities.map((facility) => (
                    <SelectItem key={facility.id} value={facility.id}>
                       {t(facility.name)} · {facility.code}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormField>
            <FormField label="Installation location" htmlFor="location" error={errors.location?.message}>
               <Input id="location" placeholder={t('Bay 4 · ceiling, 3 m')} {...register('location')} />
            </FormField>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <FormField label="Hardware" htmlFor="hardwareType" error={errors.hardwareType?.message}>
              <Input id="hardwareType" placeholder="ESP32-WROOM-32" {...register('hardwareType')} />
            </FormField>
            <FormField label="Sensor" htmlFor="sensorType" error={errors.sensorType?.message}>
              <Input id="sensorType" placeholder="MQ-2" {...register('sensorType')} />
            </FormField>
            <FormField label="Firmware" htmlFor="firmwareVersion" error={errors.firmwareVersion?.message}>
              <Input id="firmwareVersion" placeholder="1.4.2" {...register('firmwareVersion')} />
            </FormField>
          </div>

          <FormField label="Installation date" htmlFor="installationDate" error={errors.installationDate?.message}>
            <Input id="installationDate" type="date" {...register('installationDate')} />
          </FormField>

          <FormField label="Description" htmlFor="description" error={errors.description?.message}>
            <Textarea
              id="description"
              rows={2}
               placeholder={t('What this sensor covers, local alarm behaviour and access notes.')}
              {...register('description')}
            />
          </FormField>

          <div className="rounded-md border border-border bg-surface-deep/40 p-3.5">
            <div className="flex items-start gap-2">
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent" />
              <p className="text-[10px] leading-relaxed text-ink-faint">
                 {t('Thresholds are raw ADC limits configured for this installation. They are not universal safety limits and do not replace a certified gas detection system. Calibration is recorded separately and is never inferred.')}
              </p>
            </div>
            <div className="mt-3 grid gap-4 sm:grid-cols-2">
              <FormField label="Warning threshold (ADC)" htmlFor="warningAdc" error={errors.warningAdc?.message}>
                <Input id="warningAdc" type="number" min={50} max={4095} step={1} {...register('warningAdc')} />
              </FormField>
              <FormField label="Danger threshold (ADC)" htmlFor="dangerAdc" error={errors.dangerAdc?.message}>
                <Input id="dangerAdc" type="number" min={60} max={4095} step={1} {...register('dangerAdc')} />
              </FormField>
            </div>
          </div>

          <DialogFooter>
            <Button type="button" variant="secondary" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={mutation.isPending}>
              {mutation.isPending ? 'Saving…' : editing ? 'Save configuration' : 'Register device'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
