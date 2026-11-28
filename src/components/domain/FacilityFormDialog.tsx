import { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Building2 } from 'lucide-react'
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
import { FACILITY_TYPE_LABEL } from '@/lib/constants'
import type { Facility, FacilityType } from '@/lib/types'

const FACILITY_TYPES: FacilityType[] = [
  'production',
  'chemical_storage',
  'warehouse',
  'workshop',
  'utility',
  'other',
]

const schema = z.object({
  name: z.string().min(2, 'Facility name is required').max(80),
  code: z
    .string()
    .min(2, 'Code is required')
    .max(16)
    .regex(/^[A-Za-z0-9-]+$/, 'Use letters, numbers or hyphen'),
  type: z.enum(['production', 'chemical_storage', 'warehouse', 'workshop', 'utility', 'other']),
  location: z.string().max(120).optional(),
  description: z.string().max(600).optional(),
})

type FormValues = z.infer<typeof schema>

const DEFAULTS: FormValues = {
  name: '',
  code: '',
  type: 'production',
  location: '',
  description: '',
}

export function FacilityFormDialog({
  open,
  onOpenChange,
  facility,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  facility?: Facility | null
}) {
  const { profile } = useAuth()
  const { toast } = useToast()
  const { t } = useLanguage()
  const queryClient = useQueryClient()
  const editing = Boolean(facility)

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
    reset(
      facility
        ? {
            name: facility.name,
            code: facility.code,
            type: facility.type,
            location: facility.location,
            description: facility.description,
          }
        : DEFAULTS,
    )
  }, [facility, open, reset])

  const mutation = useMutation({
    mutationFn: async (values: FormValues) => {
      if (!profile?.organizationId) throw new Error('No organization is associated with this session.')
      if (facility) {
        const updated = await repository.updateFacility(facility.id, {
          name: values.name,
          code: values.code.toUpperCase(),
          type: values.type,
          location: values.location ?? '',
          description: values.description ?? '',
        })
        await recordActivity({
          organizationId: profile.organizationId,
          actor: profile,
          category: 'facility',
          message: `Facility updated — ${updated.name}`,
          detail: `Code ${updated.code}.`,
        })
        return updated
      }
      const created = await repository.createFacility(profile.organizationId, {
        name: values.name,
        code: values.code.toUpperCase(),
        type: values.type,
        location: values.location ?? '',
        description: values.description ?? '',
      })
      await recordActivity({
        organizationId: profile.organizationId,
        actor: profile,
        category: 'facility',
        message: `Facility created — ${created.name}`,
        detail: `Code ${created.code}. Devices can now be assigned to this area.`,
      })
      return created
    },
    onSuccess: (result) => {
      toast({
         title: editing ? t('Facility updated') : t('Facility created'),
         description: t('{{name}} is available for device assignment.', { name: result.name }),
        variant: 'success',
      })
      void queryClient.invalidateQueries({ queryKey: ['facilities'] })
      onOpenChange(false)
    },
    onError: (error) =>
      toast({
         title: t('Unable to save facility'),
         description: error instanceof Error ? t(error.message) : t('Unexpected error.'),
        variant: 'danger',
      }),
  })

  const type = watch('type')

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <div className="flex items-start gap-3">
            <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded border border-accent/25 bg-accent/10 text-accent">
              <Building2 className="h-4 w-4" />
            </span>
            <div>
              <DialogTitle>{editing ? 'Edit facility' : 'Create facility'}</DialogTitle>
              <DialogDescription>
                 {t('Facilities group devices and telemetry by physical area so operators can localize an event.')}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <form onSubmit={handleSubmit((values) => mutation.mutate(values))} className="space-y-4" noValidate>
          <div className="grid gap-4 sm:grid-cols-[1fr_140px]">
            <FormField label="Facility name" htmlFor="facilityName" error={errors.name?.message}>
             <Input id="facilityName" placeholder={t('Packaging Hall')} {...register('name')} />
            </FormField>
            <FormField label="Code" htmlFor="facilityCode" error={errors.code?.message}>
              <Input id="facilityCode" placeholder="PKG-01" className="font-mono uppercase" {...register('code')} />
            </FormField>
          </div>

          <FormField label="Facility type" htmlFor="facilityType" error={errors.type?.message}>
            <Select value={type} onValueChange={(value) => setValue('type', value as FacilityType)}>
              <SelectTrigger id="facilityType">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {FACILITY_TYPES.map((entry) => (
                  <SelectItem key={entry} value={entry}>
                    {FACILITY_TYPE_LABEL[entry]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </FormField>

          <FormField label="Location" htmlFor="facilityLocation" error={errors.location?.message}>
             <Input id="facilityLocation" placeholder={t('Building 4 · East wing')} {...register('location')} />
          </FormField>

          <FormField label="Description" htmlFor="facilityDescription" error={errors.description?.message}>
            <Textarea
              id="facilityDescription"
              rows={3}
               placeholder={t('Processes, hazards and access restrictions relevant to gas monitoring.')}
              {...register('description')}
            />
          </FormField>

          <DialogFooter>
            <Button type="button" variant="secondary" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={mutation.isPending}>
              {mutation.isPending ? 'Saving…' : editing ? 'Save facility' : 'Create facility'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
