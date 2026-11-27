import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { ArrowLeft, CheckCircle2, ShieldCheck } from 'lucide-react'
import { AuthLayout } from '@/components/layout/AuthLayout'
import { Button } from '@/components/ui/button'
import { Alert } from '@/components/ui/alert'
import { FormField, PasswordInput } from '@/components/forms/Fields'
import { authService } from '@/services/auth'
import { isDemoMode } from '@/iot'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { useToast } from '@/providers/ToastProvider'

const schema = z
  .object({
    password: z
      .string()
      .min(10, 'Use at least 10 characters')
      .regex(/[a-z]/, 'Include a lowercase letter')
      .regex(/[A-Z]/, 'Include an uppercase letter')
      .regex(/[0-9]/, 'Include a number'),
    confirmPassword: z.string(),
  })
  .refine((values) => values.password === values.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Passwords do not match',
  })

type FormValues = z.infer<typeof schema>

export default function ResetPasswordPage() {
  useDocumentTitle('Set new password')
  const [params] = useSearchParams()
  const token = params.get('token') ?? undefined
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState(false)
  const navigate = useNavigate()
  const { toast } = useToast()

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({ resolver: zodResolver(schema), defaultValues: { password: '', confirmPassword: '' } })

  const onSubmit = async (values: FormValues) => {
    setError(null)
    try {
      await authService.resetPassword(token, values.password)
      setDone(true)
      toast({ title: 'Password updated', description: 'Sign in with your new password.', variant: 'success' })
      setTimeout(() => navigate('/login', { replace: true }), 1600)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reset the password.')
    }
  }

  if (done) {
    return (
      <AuthLayout title="Password updated" subtitle="Your new password is active. All previous reset links are invalid.">
        <div className="rounded-lg border border-safe/25 bg-safe/[0.06] p-6 text-center">
          <CheckCircle2 className="mx-auto h-8 w-8 text-safe" />
          <p className="mt-3 text-sm font-medium text-ink">Credentials changed</p>
          <p className="mt-1.5 text-xs text-ink-muted">Redirecting to sign in…</p>
          <Button asChild className="mt-5 w-full">
            <Link to="/login">Continue to sign in</Link>
          </Button>
        </div>
      </AuthLayout>
    )
  }

  return (
    <AuthLayout
      title="Set a new password"
      subtitle="Choose a strong password that is not reused across operational systems."
      footer={
        <p className="text-center text-xs text-ink-muted">
          <Link to="/login" className="inline-flex items-center gap-1 text-accent hover:underline">
            <ArrowLeft className="h-3 w-3" /> Back to sign in
          </Link>
        </p>
      }
    >
      {isDemoMode && !token ? (
        <Alert variant="warning" title="Reset link missing" className="mb-4">
          Open this page from the reset link generated on the forgot-password screen. Demo tokens are stored
          locally and expire after one hour.
        </Alert>
      ) : null}
      {!isDemoMode && !token ? (
        <Alert variant="info" title="Recovery session" className="mb-4">
          Supabase validates the recovery session from the email link. If this page was opened directly, request
          a new reset email.
        </Alert>
      ) : null}
      {error ? (
        <Alert variant="danger" title="Reset failed" className="mb-4">
          {error}
        </Alert>
      ) : null}

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <FormField label="New password" htmlFor="password" error={errors.password?.message} hint="10+ characters">
          <PasswordInput id="password" autoComplete="new-password" placeholder="New password" {...register('password')} />
        </FormField>
        <FormField label="Confirm new password" htmlFor="confirmPassword" error={errors.confirmPassword?.message}>
          <PasswordInput id="confirmPassword" autoComplete="new-password" placeholder="Repeat new password" {...register('confirmPassword')} />
        </FormField>
        <Button type="submit" className="w-full" disabled={isSubmitting || (isDemoMode && !token)}>
          {isSubmitting ? 'Updating…' : 'Update password'}
        </Button>
      </form>

      <p className="mt-4 flex items-start gap-1.5 text-[10px] leading-relaxed text-ink-faint">
        <ShieldCheck className="mt-0.5 h-3 w-3 shrink-0" />
        Passwords are hashed before storage. INDUSTRAX never stores or logs plaintext credentials.
      </p>
    </AuthLayout>
  )
}
