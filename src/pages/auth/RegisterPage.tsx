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
  useDocumentTitle('Create organization')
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
          title: 'Workspace created',
          description: isDemoMode
            ? 'Verify the email to activate the organization.'
            : 'Check your inbox for the verification link.',
          variant: 'success',
        })
        navigate(`/verify-email?email=${encodeURIComponent(values.email)}&sent=1`)
      } else {
        toast({ title: 'Workspace ready', variant: 'success' })
        navigate('/app')
      }
    } catch (error) {
      setServerError(error instanceof Error ? error.message : 'Unable to create the account.')
    }
  }

  return (
    <AuthLayout
      title="Create your organization"
      subtitle="Set up an isolated industrial workspace. You become the organization administrator."
      footer={
        <p className="text-center text-xs text-ink-muted">
          Already have an account?{' '}
          <Link to="/login" className="font-medium text-accent hover:underline">
            Sign in
          </Link>
        </p>
      }
    >
      {serverError ? (
        <Alert variant="danger" title="Registration failed" className="mb-5">
          {serverError}
        </Alert>
      ) : null}

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label="Full name" htmlFor="fullName" error={errors.fullName?.message}>
            <Input id="fullName" autoComplete="name" placeholder="Amara Okafor" {...register('fullName')} />
          </FormField>
          <FormField label="Job title" htmlFor="jobTitle" hint="Optional" error={errors.jobTitle?.message}>
            <Input id="jobTitle" autoComplete="organization-title" placeholder="Safety Manager" {...register('jobTitle')} />
          </FormField>
        </div>

        <FormField label="Work email" htmlFor="email" error={errors.email?.message}>
          <Input id="email" type="email" autoComplete="email" placeholder="you@company.com" {...register('email')} />
        </FormField>

        <FormField label="Organization" htmlFor="organizationName" error={errors.organizationName?.message}>
          <Input id="organizationName" autoComplete="organization" placeholder="Northbridge Industrial Works" {...register('organizationName')} />
        </FormField>

        <FormField label="Password" htmlFor="password" error={errors.password?.message} hint="10+ characters">
          <PasswordInput id="password" autoComplete="new-password" placeholder="Create a strong password" {...register('password')} />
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

        <FormField label="Confirm password" htmlFor="confirmPassword" error={errors.confirmPassword?.message}>
          <PasswordInput id="confirmPassword" autoComplete="new-password" placeholder="Repeat password" {...register('confirmPassword')} />
        </FormField>

        <div>
          <label className="flex cursor-pointer items-start gap-2 text-[11px] leading-relaxed text-ink-muted">
            <input type="checkbox" className="mt-0.5 h-3.5 w-3.5 rounded border-border" {...register('terms')} />
            <span>
              I accept the{' '}
              <button type="button" onClick={() => setTermsOpen(true)} className="text-accent underline-offset-2 hover:underline">
                acceptable use, safety and privacy terms
              </button>
              , including that INDUSTRAX is not a certified gas detection system.
            </span>
          </label>
          {errors.terms?.message ? <p className="mt-1 text-[11px] text-danger">{errors.terms.message}</p> : null}
        </div>

        <Button type="submit" className="w-full" disabled={isSubmitting}>
          {isSubmitting ? 'Creating workspace…' : 'Create workspace'}
          {!isSubmitting ? <ArrowRight /> : null}
        </Button>
      </form>

      <div className="mt-5 flex items-start gap-2 rounded border border-border bg-surface-deep/40 p-3">
        <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent" />
        <p className="text-[10px] leading-relaxed text-ink-faint">
          {isDemoMode
            ? 'Demo mode: the verification step is simulated locally so you can test the full flow without an SMTP provider. A verification link is provided on the next screen.'
            : 'A verification email will be sent by Supabase Auth. Protected features remain locked until the address is confirmed.'}
        </p>
      </div>

      <Dialog open={termsOpen} onOpenChange={setTermsOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Safety and acceptable use</DialogTitle>
            <DialogDescription>Summary for this demonstration build.</DialogDescription>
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
                <p>{item}</p>
              </div>
            ))}
          </div>
          <Button className="mt-5 w-full" onClick={() => setTermsOpen(false)}>
            Understood
          </Button>
        </DialogContent>
      </Dialog>
    </AuthLayout>
  )
}
