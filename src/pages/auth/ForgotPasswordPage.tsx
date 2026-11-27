import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { ArrowLeft, ArrowRight, CheckCircle2, FlaskConical, Mail } from 'lucide-react'
import { AuthLayout } from '@/components/layout/AuthLayout'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Alert } from '@/components/ui/alert'
import { FormField } from '@/components/forms/Fields'
import { authService } from '@/services/auth'
import { isDemoMode } from '@/iot'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'

const schema = z.object({ email: z.string().email('Enter a valid email address') })
type FormValues = z.infer<typeof schema>

export default function ForgotPasswordPage() {
  useDocumentTitle('Reset password')
  const [sent, setSent] = useState(false)
  const [demoUrl, setDemoUrl] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    getValues,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({ resolver: zodResolver(schema), defaultValues: { email: '' } })

  const onSubmit = async (values: FormValues) => {
    setError(null)
    try {
      const result = await authService.requestPasswordReset(values.email)
      setSent(true)
      if (result.demoResetUrl) setDemoUrl(result.demoResetUrl)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to request a reset.')
    }
  }

  return (
    <AuthLayout
      title="Reset your password"
      subtitle="We will send a time-limited reset link to the verified address on your account."
      footer={
        <p className="text-center text-xs text-ink-muted">
          <Link to="/login" className="inline-flex items-center gap-1 text-accent hover:underline">
            <ArrowLeft className="h-3 w-3" /> Back to sign in
          </Link>
        </p>
      }
    >
      {sent ? (
        <div className="space-y-4">
          <div className="rounded-lg border border-safe/25 bg-safe/[0.06] p-5">
            <CheckCircle2 className="h-6 w-6 text-safe" />
            <p className="mt-2.5 text-sm font-medium text-ink">Request received</p>
            <p className="mt-1.5 text-xs leading-relaxed text-ink-muted">
              If an account exists for <span className="font-mono text-ink">{getValues('email')}</span>, a reset
              link has been issued. The response is intentionally identical for unknown addresses.
            </p>
          </div>

          {isDemoMode && demoUrl ? (
            <div className="rounded-lg border border-warn/25 bg-warn/[0.06] p-4">
              <p className="flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-label text-warn">
                <FlaskConical className="h-3 w-3" /> Demo reset link
              </p>
              <p className="mt-1.5 text-[10px] leading-relaxed text-ink-muted">
                No email is sent in demo mode. Open the local reset page to set a new password.
              </p>
              <Button asChild size="sm" className="mt-3">
                <Link to={new URL(demoUrl).pathname + new URL(demoUrl).search}>
                  Open reset page <ArrowRight />
                </Link>
              </Button>
            </div>
          ) : null}

          {!isDemoMode ? (
            <Alert variant="info" title="Email delivery">
              The reset link is sent by Supabase Auth. Check spam if it does not arrive within a few minutes.
            </Alert>
          ) : null}

          <Button variant="secondary" className="w-full" onClick={() => setSent(false)}>
            Use a different email
          </Button>
        </div>
      ) : (
        <>
          {error ? (
            <Alert variant="danger" className="mb-4">
              {error}
            </Alert>
          ) : null}
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
            <FormField label="Work email" htmlFor="email" error={errors.email?.message}>
              <Input id="email" type="email" autoComplete="email" placeholder="you@company.com" {...register('email')} />
            </FormField>
            <Button type="submit" className="w-full" disabled={isSubmitting}>
              {isSubmitting ? 'Issuing link…' : 'Send reset link'}
              {!isSubmitting ? <Mail /> : null}
            </Button>
          </form>
          <p className="mt-4 text-[10px] leading-relaxed text-ink-faint">
            Reset links expire after one hour. Requesting a new link invalidates previous links for the account.
          </p>
        </>
      )}
    </AuthLayout>
  )
}
