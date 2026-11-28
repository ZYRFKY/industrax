import { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import {
  BadgeCheck,
  Building2,
  Camera,
  Mail,
  Save,
  ShieldCheck,
  UserRound,
} from 'lucide-react'
import { PageHeader } from '@/components/domain/PageHeader'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { FormField } from '@/components/forms/Fields'
import { useAuth } from '@/providers/AuthProvider'
import { useToast } from '@/providers/ToastProvider'
import { useOrganization, usePermissions } from '@/hooks/useWorkspace'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { repository, isDemoMode } from '@/iot'
import { ROLE_DESCRIPTION, ROLE_LABEL } from '@/lib/constants'
import { initials } from '@/lib/utils'
import { useLanguage } from '@/providers/LanguageProvider'

const schema = z.object({
  fullName: z.string().min(2, 'Enter your full name').max(80),
  jobTitle: z.string().max(80).optional(),
  avatarUrl: z.union([z.string().url('Enter a valid image URL'), z.literal('')]).optional(),
})

type FormValues = z.infer<typeof schema>

export default function ProfilePage() {
  const { t } = useLanguage()
  useDocumentTitle(t('User profile'))
  const { profile, refresh } = useAuth()
  const { data: organization } = useOrganization()
  const { role } = usePermissions()
  const { toast } = useToast()
  const queryClient = useQueryClient()

  const {
    register,
    reset,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { fullName: '', jobTitle: '', avatarUrl: '' },
  })

  useEffect(() => {
    if (!profile) return
    reset({
      fullName: profile.fullName,
      jobTitle: profile.jobTitle ?? '',
      avatarUrl: profile.avatarUrl ?? '',
    })
  }, [profile, reset])

  const avatarUrl = watch('avatarUrl')

  const mutation = useMutation({
    mutationFn: async (values: FormValues) => {
      if (!profile) throw new Error('No signed-in profile.')
      const updated = await repository.updateProfile(profile.id, {
        fullName: values.fullName.trim(),
        jobTitle: values.jobTitle?.trim() || null,
        avatarUrl: values.avatarUrl?.trim() || null,
        lastActiveAt: new Date().toISOString(),
      })
      await refresh()
      return updated
    },
    onSuccess: (updated) => {
       toast({ title: t('Profile saved'), description: t('{{name}} account details were updated.', { name: updated.fullName }), variant: 'success' })
      void queryClient.invalidateQueries({ queryKey: ['members'] })
    },
    onError: (error) =>
      toast({
         title: t('Unable to save profile'),
         description: error instanceof Error ? t(error.message) : t('Unexpected error.'),
        variant: 'danger',
      }),
  })

  if (!profile) return null

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="Account"
        title="User profile"
        description="Manage your identity and the account details shown in the organization audit trail."
      />

      <div className="grid gap-4 lg:grid-cols-[280px_1fr]">
        <Card>
          <CardContent className="flex flex-col items-center p-6 text-center">
            <Avatar className="h-20 w-20">
              {avatarUrl ? <AvatarImage src={avatarUrl} alt="" /> : null}
              <AvatarFallback className="text-lg">{initials(profile.fullName)}</AvatarFallback>
            </Avatar>
            <p className="mt-4 text-sm font-semibold text-ink">{profile.fullName}</p>
            <p className="mt-1 text-[10px] text-ink-faint">{profile.email}</p>
             <Badge variant="default" className="mt-3">{t(ROLE_LABEL[profile.role])}</Badge>
            <div className="mt-5 w-full space-y-2 border-t border-border pt-4 text-left text-[10px]">
              <div className="flex items-center gap-2 text-ink-muted">
                <Mail className="h-3.5 w-3.5 text-ink-faint" />
                <span className="truncate">{profile.email}</span>
                 {profile.emailVerified ? <Badge variant="safe" className="ml-auto">Verified</Badge> : null}
              </div>
              <div className="flex items-center gap-2 text-ink-muted">
                <Building2 className="h-3.5 w-3.5 text-ink-faint" />
                 <span className="truncate">{organization?.name ?? t('Organization')}</span>
              </div>
              <div className="flex items-center gap-2 text-ink-muted">
                <ShieldCheck className="h-3.5 w-3.5 text-ink-faint" />
                 <span>{t('Organization-isolated account')}</span>
              </div>
            </div>
          </CardContent>
        </Card>

        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Personal details</CardTitle>
               <p className="mt-1 text-2xs text-ink-faint">{t('These details identify you in operator notes and audit records.')}</p>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSubmit((values) => mutation.mutate(values))} className="space-y-4" noValidate>
                <div className="grid gap-4 sm:grid-cols-2">
                  <FormField label="Full name" htmlFor="profile-name" error={errors.fullName?.message}>
                    <Input id="profile-name" autoComplete="name" {...register('fullName')} />
                  </FormField>
                  <FormField label="Job title" htmlFor="profile-title" hint="Optional" error={errors.jobTitle?.message}>
                     <Input id="profile-title" autoComplete="organization-title" placeholder={t('Control room operator')} {...register('jobTitle')} />
                  </FormField>
                </div>
                <FormField label="Profile image URL" htmlFor="profile-avatar" hint="Optional" error={errors.avatarUrl?.message}>
                  <div className="relative">
                    <Camera className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-faint" />
                     <Input id="profile-avatar" className="pl-8" placeholder={t('https://…')} {...register('avatarUrl')} />
                  </div>
                </FormField>
                <div className="flex justify-end">
                  <Button type="submit" disabled={mutation.isPending}>
                     <Save /> {mutation.isPending ? t('Saving…') : t('Save profile')}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Access and security</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-3 sm:grid-cols-2">
              <div className="rounded border border-border bg-surface-deep/35 p-3">
                <div className="flex items-center gap-2">
                  <BadgeCheck className="h-4 w-4 text-safe" />
                   <p className="text-xs font-medium text-ink">{t('Email verification')}</p>
                </div>
                <p className="mt-1.5 text-[10px] leading-relaxed text-ink-faint">
                   {profile.emailVerified ? t('Your email address is verified and can access the workspace.') : t('Verification is required before protected monitoring pages can be opened.')}
                </p>
              </div>
              <div className="rounded border border-border bg-surface-deep/35 p-3">
                <div className="flex items-center gap-2">
                  <UserRound className="h-4 w-4 text-accent" />
                   <p className="text-xs font-medium text-ink">{t(ROLE_LABEL[profile.role])}</p>
                </div>
                 <p className="mt-1.5 text-[10px] leading-relaxed text-ink-faint">{t(ROLE_DESCRIPTION[profile.role])}</p>
              </div>
              <div className="sm:col-span-2 flex items-start gap-2 rounded border border-border bg-surface-deep/40 p-3">
                <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent" />
                <p className="text-[10px] leading-relaxed text-ink-faint">
                  {isDemoMode
                     ? t('Demo credentials are stored as SHA-256 hashes in local demo state. Configure Supabase Auth before using this application with real accounts.')
                     : t('Authentication is handled by Supabase Auth. Organization membership and data access are enforced server-side with RLS.')}
                </p>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}
