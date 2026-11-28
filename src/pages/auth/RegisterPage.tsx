import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { ArrowRight, Check, ShieldCheck } from 'lucide-react'
import { AuthLayout } from '@/components/layout/AuthLayout'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Alert } from '@/components/ui/alert'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { FormField, PasswordInput } from '@/components/forms/Fields'
import { useAuth } from '@/providers/AuthProvider'
import { useToast } from '@/providers/ToastProvider'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { isDemoMode } from '@/iot'
import { cn } from '@/lib/utils'
import { useLanguage } from '@/providers/LanguageProvider'

const schema = z
  .object({
    fullName: z.string().min(2, 'Enter your full name').max(80),
    email: z.string().email('Enter a valid work email'),
    organizationName: z.string().min(2, 'Organization name is required').max(100),
    jobTitle: z.string().max(80).optional(),
    password: z
      .string()
      .min(10, 'Use at least 10 characters')
      .regex(/[a-z]/, 'Include a lowercase letter')
      .regex(/[A-Z]/, 'Include an uppercase letter')
      .regex(/[0-9]/, 'Include a number'),
    confirmPassword: z.string(),
    terms: z.literal(true, { errorMap: () => ({ message: 'You must accept the terms to continue' }) }),
  })
  .refine((values) => values.password === values.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Passwords do not match',
  })

type FormValues = z.infer<typeof schema>

function passwordScore(password: string): number {
  let score = 0
  if (password.length >= 10) score++
  if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score++
  if (/[0-9]/.test(password)) score++
  if (/[^A-Za-z0-9]/.test(password)) score++
  return score
}

export default function RegisterPage() {
  const { t } = useLanguage()
  useDocumentTitle(t('Create organization'))
  const { signUp } = useAuth()
  const { toast } = useToast()
  const navigate = useNavigate()
  const [serverError, setServerError] = useState<string | null>(null)
  const [termsOpen, setTermsOpen] = useState(false)

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      fullName: '',
      email: '',
      organizationName: '',
      jobTitle: '',
      password: '',
      confirmPassword: '',
    },
  })

  const password = watch('password') ?? ''
  const score = passwordScore(password)

  const onSubmit = async (values: FormValues) => {
    setServerError(null)
    try {
      const result = await signUp({
        fullName: values.fullName,
        email: values.email,
        password: values.password,
        organizationName: values.organizationName,
        jobTitle: values.jobTitle,
      })
      if (result.requiresVerification) {
        toast({
           title: t('Workspace created'),
          description: isDemoMode
             ? t('Verify the email to activate the organization.')
             : t('Check your inbox for the verification link.'),
          variant: 'success',
        })
        navigate(`/verify-email?email=${encodeURIComponent(values.email)}&sent=1`)
      } else {
         toast({ title: t('Workspace ready'), variant: 'success' })
        navigate('/app')
      }
    } catch (error) {
       setServerError(error instanceof Error ? error.message : t('Unable to create the account.'))
    }
  }

  return (
    <AuthLayout
       title={t('Create your organization')}
       subtitle={t('Set up an isolated industrial workspace. You become the organization administrator.')}
      footer={
        <p className="text-center text-xs text-ink-muted">
           {t('Already have an account?')}{' '}
          <Link to="/login" className="font-medium text-accent hover:underline">
             {t('Sign in')}
          </Link>
        </p>
      }
    >
      {serverError ? (
         <Alert variant="danger" title={t('Registration failed')} className="mb-5">
           {t(serverError)}
        </Alert>
      ) : null}

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <div className="grid gap-4 sm:grid-cols-2">
           <FormField label={t('Full name')} htmlFor="fullName" error={errors.fullName?.message ? t(errors.fullName.message) : undefined}>
            <Input id="fullName" autoComplete="name" placeholder={t('Amara Okafor')} {...register('fullName')} />
          </FormField>
           <FormField label={t('Job title')} htmlFor="jobTitle" hint={t('Optional')} error={errors.jobTitle?.message ? t(errors.jobTitle.message) : undefined}>
            <Input id="jobTitle" autoComplete="organization-title" placeholder={t('Safety Manager')} {...register('jobTitle')} />
          </FormField>
        </div>

         <FormField label={t('Work email')} htmlFor="email" error={errors.email?.message ? t(errors.email.message) : undefined}>
          <Input id="email" type="email" autoComplete="email" placeholder="you@company.com" {...register('email')} />
        </FormField>

         <FormField label={t('Organization')} htmlFor="organizationName" error={errors.organizationName?.message ? t(errors.organizationName.message) : undefined}>
          <Input id="organizationName" autoComplete="organization" placeholder={t('Northbridge Industrial Works')} {...register('organizationName')} />
        </FormField>

         <FormField label={t('Password')} htmlFor="password" error={errors.password?.message ? t(errors.password.message) : undefined} hint={t('10+ characters')}>
            <PasswordInput id="password" autoComplete="new-password" placeholder={t('Create a strong password')} {...register('password')} />
        </FormField>
        <div className="flex gap-1">
          {[0, 1, 2, 3].map((index) => (
            <span
              key={index}
              className={cn(
                'h-1 flex-1 rounded-full bg-white/[0.07]',
                index < score && score <= 2 && 'bg-warn',
                index < score && score > 2 && 'bg-safe',
              )}
            />
          ))}
        </div>

         <FormField label={t('Confirm password')} htmlFor="confirmPassword" error={errors.confirmPassword?.message ? t(errors.confirmPassword.message) : undefined}>
            <PasswordInput id="confirmPassword" autoComplete="new-password" placeholder={t('Repeat password')} {...register('confirmPassword')} />
        </FormField>

        <div>
          <label className="flex cursor-pointer items-start gap-2 text-[11px] leading-relaxed text-ink-muted">
            <input type="checkbox" className="mt-0.5 h-3.5 w-3.5 rounded border-border" {...register('terms')} />
            <span>
               {t('I accept the')}{' '}
              <button type="button" onClick={() => setTermsOpen(true)} className="text-accent underline-offset-2 hover:underline">
                 {t('acceptable use, safety and privacy terms')}
              </button>
               , {t('including that INDUSTRAX is not a certified gas detection system.')}
            </span>
          </label>
           {errors.terms?.message ? <p className="mt-1 text-[11px] text-danger">{t(errors.terms.message)}</p> : null}
        </div>

        <Button type="submit" className="w-full" disabled={isSubmitting}>
           {isSubmitting ? t('Creating workspace…') : t('Create workspace')}
          {!isSubmitting ? <ArrowRight /> : null}
        </Button>
      </form>

      <div className="mt-5 flex items-start gap-2 rounded border border-border bg-surface-deep/40 p-3">
        <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent" />
        <p className="text-[10px] leading-relaxed text-ink-faint">
          {isDemoMode
             ? t('Demo mode: the verification step is simulated locally so you can test the full flow without an SMTP provider. A verification link is provided on the next screen.')
             : t('A verification email will be sent by Supabase Auth. Protected features remain locked until the address is confirmed.')}
        </p>
      </div>

      <Dialog open={termsOpen} onOpenChange={setTermsOpen}>
        <DialogContent>
          <DialogHeader>
             <DialogTitle>{t('Safety and acceptable use')}</DialogTitle>
             <DialogDescription>{t('Summary for this demonstration build.')}</DialogDescription>
          </DialogHeader>
          <div className="space-y-3 text-xs leading-relaxed text-ink-muted">
            {[
              'INDUSTRAX is a monitoring and workflow platform, not a certified gas detection or life-safety system. Do not rely on it as the sole means of protecting people or property.',
              'MQ-2 sensors respond broadly to combustible gases and smoke. Individual gas identification and accurate concentration require validated calibration for the installation.',
              'Simulated readings are labelled DEMO DATA and must never be treated as real measurements.',
              'Remote commands are limited to approved non-safety equipment. Local interlocks, alarms and emergency responses must remain independent of cloud connectivity.',
              'Your organization data is isolated. Do not attempt to access another organization’s records, devices or telemetry.',
            ].map((item) => (
              <div key={item} className="flex gap-2">
                <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent" />
                 <p>{t(item)}</p>
              </div>
            ))}
          </div>
          <Button className="mt-5 w-full" onClick={() => setTermsOpen(false)}>
             {t('Understood')}
          </Button>
        </DialogContent>
      </Dialog>
    </AuthLayout>
  )
}
