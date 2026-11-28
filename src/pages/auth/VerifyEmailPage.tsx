import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowRight, CheckCircle2, FlaskConical, MailCheck, MailWarning, RefreshCw } from 'lucide-react'
import { AuthLayout } from '@/components/layout/AuthLayout'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Alert } from '@/components/ui/alert'
import { FormField } from '@/components/forms/Fields'
import { useAuth } from '@/providers/AuthProvider'
import { authService } from '@/services/auth'
import { isDemoMode } from '@/iot'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { useToast } from '@/providers/ToastProvider'
import { useLanguage } from '@/providers/LanguageProvider'

type Status = 'idle' | 'verifying' | 'success' | 'error'

export default function VerifyEmailPage() {
  const { t } = useLanguage()
  useDocumentTitle(t('Verify email'))
  const [params] = useSearchParams()
  const token = params.get('token') ?? undefined
  const emailParam = params.get('email') ?? ''
  const { profile, refresh } = useAuth()
  const { toast } = useToast()
  const navigate = useNavigate()
  const [status, setStatus] = useState<Status>('idle')
  const [error, setError] = useState<string | null>(null)
  const [email, setEmail] = useState(emailParam || profile?.email || '')
  const [demoUrl, setDemoUrl] = useState<string | null>(null)
  const [resending, setResending] = useState(false)
  const attempted = useRef(false)

  const pendingToken = (() => {
    try {
      const raw = localStorage.getItem('industrax.pending.verification')
      return raw ? (JSON.parse(raw) as { token: string; email: string }).token : null
    } catch {
      return null
    }
  })()

  const runVerification = async (value: string) => {
    setStatus('verifying')
    setError(null)
    try {
      const result = await authService.verifyEmail(value)
      await refresh()
      setStatus('success')
       toast({ title: t('Email verified'), description: t('Your workspace is now active.'), variant: 'success' })
      if (result.profile) {
        setTimeout(() => navigate('/app', { replace: true }), 900)
      }
    } catch (err) {
      setStatus('error')
       setError(err instanceof Error ? err.message : t('Verification failed.'))
    }
  }

  useEffect(() => {
    if (attempted.current) return
    if (token) {
      attempted.current = true
      void runVerification(token)
      return
    }
    if (profile?.emailVerified) {
      setStatus('success')
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, profile?.emailVerified])

  const resend = async () => {
    setResending(true)
    setError(null)
    try {
      const result = await authService.resendVerification(email)
      if (result.demoVerificationUrl) {
        setDemoUrl(result.demoVerificationUrl)
         toast({ title: t('Demo verification link generated'), variant: 'success' })
      } else {
        toast({
           title: t('Verification email sent'),
           description: t('Check your inbox and spam folder.'),
          variant: 'success',
        })
      }
    } catch (err) {
       setError(err instanceof Error ? t(err.message) : t('Unable to resend the verification email.'))
    } finally {
      setResending(false)
    }
  }

  if (status === 'verifying') {
    return (
         <AuthLayout title={t('Verifying your email')} subtitle={t('Confirming the verification token and activating your workspace.')}>
        <div className="flex flex-col items-center gap-4 rounded-lg border border-border bg-surface p-8">
          <RefreshCw className="h-6 w-6 animate-spin text-accent" />
           <p className="text-xs text-ink-muted">{t('Validating token…')}</p>
        </div>
      </AuthLayout>
    )
  }

  if (status === 'success' || profile?.emailVerified) {
    return (
      <AuthLayout
         title={t('Email verified')}
         subtitle={t('Your address is confirmed and protected features are unlocked.')}
        footer={
          <p className="text-center text-xs text-ink-muted">
             {t('Need to sign in with a different account?')}{' '}
             <Link to="/login" className="text-accent hover:underline">{t('Go to sign in')}</Link>
          </p>
        }
      >
        <div className="rounded-lg border border-safe/25 bg-safe/[0.06] p-6 text-center">
          <CheckCircle2 className="mx-auto h-8 w-8 text-safe" />
           <p className="mt-3 text-sm font-medium text-ink">{t('Verification complete')}</p>
          <p className="mt-1.5 text-xs leading-relaxed text-ink-muted">
             {profile?.email ?? email} {t('is verified. Redirecting to your workspace…')}
          </p>
          <Button asChild className="mt-5 w-full">
            <Link to="/app">
               {t('Open workspace')} <ArrowRight />
            </Link>
          </Button>
        </div>
      </AuthLayout>
    )
  }

  return (
    <AuthLayout
       title={t('Verify your email')}
       subtitle={t('Confirm your work email to activate monitoring, alerts and device operations.')}
      footer={
        <p className="text-center text-xs text-ink-muted">
           {t('Wrong address?')}{' '}
           <Link to="/register" className="text-accent hover:underline">{t('Create a new workspace')}</Link>
        </p>
      }
    >
      <div className="rounded-lg border border-border bg-surface p-6">
        <MailCheck className="h-7 w-7 text-accent" />
         <p className="mt-3 text-sm font-medium text-ink">{t('Check your inbox')}</p>
        <p className="mt-1.5 text-xs leading-relaxed text-ink-muted">
          {isDemoMode
             ? t('This demo build does not send external email. Use the local verification link below to complete the flow exactly as a real user would.')
             : `${t('We sent a verification link to')} ${email || t('your email address')}. ${t('The link expires after 24 hours.')}`}
        </p>

        {isDemoMode && (pendingToken || demoUrl) ? (
          <div className="mt-4 rounded border border-warn/25 bg-warn/[0.06] p-3">
            <p className="flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-label text-warn">
               <FlaskConical className="h-3 w-3" /> {t('Demo verification link')}
            </p>
            <p className="mt-1.5 text-[10px] leading-relaxed text-ink-muted">
               {t('Simulates clicking the link in the verification email.')}
            </p>
            <Button
              size="sm"
              className="mt-2.5"
              onClick={() => void runVerification(demoUrl ? new URL(demoUrl).searchParams.get('token')! : pendingToken!)}
            >
               {t('Verify this demo account')} <ArrowRight />
            </Button>
          </div>
        ) : null}

        {demoUrl ? (
          <p className="mt-3 break-all font-mono text-[10px] text-ink-faint">{demoUrl}</p>
        ) : null}
      </div>

      {error ? (
         <Alert variant="danger" title={t('Verification problem')} className="mt-4">
           {t(error)}
        </Alert>
      ) : null}

      <div className="mt-6 space-y-3">
         <FormField label={t('Email address')} htmlFor="verify-email">
          <Input
            id="verify-email"
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
             placeholder={t('you@company.com')}
          />
        </FormField>
        <Button variant="secondary" className="w-full" onClick={() => void resend()} disabled={resending || !email}>
           {resending ? t('Sending…') : t('Resend verification email')}
        </Button>
        <p className="flex items-start gap-1.5 text-[10px] leading-relaxed text-ink-faint">
          <MailWarning className="mt-0.5 h-3 w-3 shrink-0" />
           {t('Protected routes remain blocked until the address is verified. Organization membership is validated separately on every request.')}
        </p>
      </div>
    </AuthLayout>
  )
}
