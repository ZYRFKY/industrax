import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { ArrowRight, FlaskConical, ShieldCheck } from 'lucide-react'
import { AuthLayout } from '@/components/layout/AuthLayout'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Alert } from '@/components/ui/alert'
import { FormField, PasswordInput } from '@/components/forms/Fields'
import { Badge } from '@/components/ui/badge'
import { useAuth } from '@/providers/AuthProvider'
import { useToast } from '@/providers/ToastProvider'
import { DEMO_ACCOUNTS } from '@/lib/constants'
import { isDemoMode } from '@/iot'
import { AuthError } from '@/services/auth'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { useLanguage } from '@/providers/LanguageProvider'

const schema = z.object({
  email: z.string().min(1, 'Work email is required').email('Enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
  remember: z.boolean().default(true),
})

type FormValues = z.infer<typeof schema>

export default function LoginPage() {
  const { t } = useLanguage()
  useDocumentTitle(t('Sign in'))
  const { signIn } = useAuth()
  const { toast } = useToast()
  const navigate = useNavigate()
  const location = useLocation()
  const [serverError, setServerError] = useState<{ message: string; code?: string } | null>(null)
  const [demoLoading, setDemoLoading] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { email: '', password: '', remember: true },
  })

  const redirectTo = (location.state as { from?: string } | null)?.from ?? '/app'

  const onSubmit = async (values: FormValues) => {
    setServerError(null)
    try {
      const profile = await signIn(values.email, values.password, values.remember)
       toast({ title: t('Welcome back, {{name}}', { name: profile.fullName.split(' ')[0] }), variant: 'success' })
      navigate(redirectTo, { replace: true })
    } catch (error) {
      const authError = error instanceof AuthError ? error : null
       setServerError({
         message: error instanceof Error ? t(error.message) : t('Unable to sign in.'),
        code: authError?.code,
      })
    }
  }

  const demoLogin = async (email: string, password: string) => {
    setServerError(null)
    setDemoLoading(email)
    try {
      const profile = await signIn(email, password, true)
       toast({ title: t('Signed in as {{name}}', { name: profile.fullName }), description: t('Demo workspace loaded.'), variant: 'success' })
      navigate('/app', { replace: true })
    } catch (error) {
       setServerError({ message: error instanceof Error ? t(error.message) : t('Unable to sign in.') })
    } finally {
      setDemoLoading(null)
    }
  }

  return (
    <AuthLayout
       title={t('Sign in to your workspace')}
       subtitle={t('Access live monitoring, alert response and device operations for your organization.')}
      footer={
        <p className="text-center text-xs text-ink-muted">
           {t('New to INDUSTRAX?')}{' '}
          <Link to="/register" className="font-medium text-accent hover:underline">
             {t('Create an organization')}
          </Link>
        </p>
      }
    >
      {serverError ? (
         <Alert variant="danger" title={t('Sign-in failed')} className="mb-5">
           {t(serverError.message)}
          {serverError.code === 'EMAIL_UNVERIFIED' ? (
            <>
              {' '}
              <Link to="/verify-email" className="font-medium text-accent hover:underline">
                 {t('Open verification')}
              </Link>
            </>
          ) : null}
        </Alert>
      ) : null}

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
         <FormField label={t('Work email')} htmlFor="email" error={errors.email?.message ? t(errors.email.message) : undefined}>
           <Input id="email" type="email" autoComplete="email" placeholder={t('you@company.com')} {...register('email')} />
        </FormField>
        <FormField
           label={t('Password')}
          htmlFor="password"
           error={errors.password?.message ? t(errors.password.message) : undefined}
          hint={
            <Link to="/forgot-password" className="text-[10px] text-accent hover:underline">
               {t('Forgot password?')}
            </Link>
          }
        >
          <PasswordInput id="password" autoComplete="current-password" placeholder="••••••••••" {...register('password')} />
        </FormField>

        <label className="flex cursor-pointer items-center gap-2 text-xs text-ink-muted">
          <input type="checkbox" className="h-3.5 w-3.5 rounded border-border" {...register('remember')} />
           {t('Keep me signed in on this device')}
        </label>

        <Button type="submit" className="w-full" disabled={isSubmitting}>
           {isSubmitting ? t('Signing in…') : t('Sign in')}
          {!isSubmitting ? <ArrowRight /> : null}
        </Button>
      </form>

      {isDemoMode ? (
        <div className="mt-7">
          <div className="mb-3 flex items-center gap-2">
            <div className="h-px flex-1 bg-border" />
            <span className="flex items-center gap-1.5 text-[10px] uppercase tracking-label text-ink-faint">
               <FlaskConical className="h-3 w-3" /> {t('Demo access')}
            </span>
            <div className="h-px flex-1 bg-border" />
          </div>
          <div className="space-y-1.5">
            {DEMO_ACCOUNTS.map((account) => (
              <button
                key={account.email}
                type="button"
                disabled={demoLoading !== null}
                onClick={() => void demoLogin(account.email, account.password)}
                className="group flex w-full items-center justify-between gap-3 rounded-md border border-border bg-surface-deep/40 px-3 py-2.5 text-left transition-colors hover:border-accent/30 hover:bg-accent/[0.04] disabled:opacity-60"
              >
                <span className="min-w-0">
                  <span className="flex items-center gap-2">
                     <span className="text-xs font-medium text-ink">{t(account.label)}</span>
                    <Badge variant="muted" className="normal-case tracking-normal">{account.name}</Badge>
                  </span>
                  <span className="mt-0.5 block truncate font-mono text-[10px] text-ink-faint">{account.email}</span>
                </span>
                <span className="flex shrink-0 items-center gap-1 text-[10px] text-ink-faint transition-colors group-hover:text-accent">
                   {demoLoading === account.email ? t('Signing in…') : t('Use')}
                  <ArrowRight className="h-3 w-3" />
                </span>
              </button>
            ))}
          </div>
          <p className="mt-3 flex items-start gap-1.5 text-[10px] leading-relaxed text-ink-faint">
            <ShieldCheck className="mt-0.5 h-3 w-3 shrink-0" />
             {t('Demo accounts share the password')} <span className="font-mono text-ink-muted">Industrax!2026</span>. {t('Data is stored locally in this browser. No external email is sent.')}
          </p>
        </div>
      ) : null}
    </AuthLayout>
  )
}
