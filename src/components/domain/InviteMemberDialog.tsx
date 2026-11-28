import { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Mail, UserPlus } from 'lucide-react'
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
import { repository, isDemoMode } from '@/iot'
import { recordActivity } from '@/lib/audit'
import { ROLE_DESCRIPTION, ROLE_LABEL } from '@/lib/constants'
import type { Role } from '@/lib/types'

const schema = z.object({
  fullName: z.string().min(2, 'Enter the member’s full name').max(80),
  email: z.string().email('Enter a valid work email'),
  jobTitle: z.string().max(80).optional(),
  role: z.enum(['ORG_ADMIN', 'OPERATOR', 'VIEWER']),
})

type FormValues = z.infer<typeof schema>

const DEFAULTS: FormValues = { fullName: '', email: '', jobTitle: '', role: 'OPERATOR' }

export function InviteMemberDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const { profile } = useAuth()
  const { toast } = useToast()
  const { t } = useLanguage()
  const queryClient = useQueryClient()

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    watch,
    formState: { errors },
  } = useForm<FormValues>({ resolver: zodResolver(schema), defaultValues: DEFAULTS })

  useEffect(() => {
    if (open) reset(DEFAULTS)
  }, [open, reset])

  const mutation = useMutation({
    mutationFn: async (values: FormValues) => {
      if (!profile?.organizationId) throw new Error('No organization in session.')
      const member = await repository.addMember(profile.organizationId, {
        fullName: values.fullName,
        email: values.email,
        role: values.role,
        jobTitle: values.jobTitle,
      })
      await recordActivity({
        organizationId: profile.organizationId,
        actor: profile,
        category: 'team',
        message: `Member invited — ${values.fullName}`,
        detail: `${values.email} invited as ${ROLE_LABEL[values.role]}.`,
      })
      return member
    },
    onSuccess: (member) => {
      toast({
         title: t('Invitation created'),
         description: isDemoMode
           ? t('{{email}} is listed as invited. Demo mode does not send external email.', { email: member.email })
           : t('An invitation email is being delivered to {{email}}.', { email: member.email }),
        variant: 'success',
      })
      void queryClient.invalidateQueries({ queryKey: ['members'] })
      onOpenChange(false)
    },
    onError: (error) =>
      toast({
         title: t('Unable to invite member'),
         description: error instanceof Error ? t(error.message) : t('Unexpected error.'),
        variant: 'danger',
      }),
  })

  const role = watch('role') as Role

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <div className="flex items-start gap-3">
            <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded border border-accent/25 bg-accent/10 text-accent">
              <UserPlus className="h-4 w-4" />
            </span>
            <div>
              <DialogTitle>Invite team member</DialogTitle>
              <DialogDescription>
                 {t('Invitations are scoped to this organization. Roles are enforced by database row-level security, not only by the interface.')}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <form onSubmit={handleSubmit((values) => mutation.mutate(values))} className="space-y-4" noValidate>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Full name" htmlFor="invite-name" error={errors.fullName?.message}>
              <Input id="invite-name" placeholder="Lena Fischer" {...register('fullName')} />
            </FormField>
            <FormField label="Job title" htmlFor="invite-title" hint="Optional" error={errors.jobTitle?.message}>
               <Input id="invite-title" placeholder={t('Shift Supervisor')} {...register('jobTitle')} />
            </FormField>
          </div>
          <FormField label="Work email" htmlFor="invite-email" error={errors.email?.message}>
             <Input id="invite-email" type="email" placeholder={t('lena@company.com')} {...register('email')} />
          </FormField>
          <FormField label="Role" htmlFor="invite-role" error={errors.role?.message}>
            <Select value={role} onValueChange={(value) => setValue('role', value as FormValues['role'])}>
              <SelectTrigger id="invite-role">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {(['ORG_ADMIN', 'OPERATOR', 'VIEWER'] as const).map((entry) => (
                  <SelectItem key={entry} value={entry}>
                    {ROLE_LABEL[entry]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="mt-1.5 text-[10px] leading-relaxed text-ink-faint">{ROLE_DESCRIPTION[role]}</p>
          </FormField>

          <div className="flex items-start gap-2 rounded border border-border bg-surface-deep/40 p-3">
            <Mail className="mt-0.5 h-3.5 w-3.5 shrink-0 text-ink-faint" />
            <p className="text-[10px] leading-relaxed text-ink-faint">
              {isDemoMode
                 ? t('Demo mode records the invitation locally. No email is sent and no external account is created.')
                 : t('The invitation email is sent by a server-side function. The service role key never reaches the browser.')}
            </p>
          </div>

          <DialogFooter>
            <Button type="button" variant="secondary" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={mutation.isPending}>
              {mutation.isPending ? 'Inviting…' : 'Send invitation'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
