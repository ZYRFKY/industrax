import type { Profile } from '@/lib/types'
import { env } from '@/lib/env'
import { requireSupabase } from '@/lib/supabase'
import { AuthError, type AuthService, type SignUpInput } from './AuthService'

export class SupabaseAuthService implements AuthService {
  readonly mode = 'live' as const
  private sb = requireSupabase()

  async getCurrentProfile(): Promise<Profile | null> {
    const { data } = await this.sb.auth.getUser()
    if (!data.user) return null
    return this.loadProfile(data.user.id)
  }

  private async loadProfile(userId: string, attempts = 3): Promise<Profile | null> {
    for (let i = 0; i < attempts; i++) {
      const { data, error } = await this.sb.from('profiles').select('*').eq('id', userId).maybeSingle()
      if (data) {
        return {
          id: data.id,
          fullName: data.full_name,
          email: data.email,
          avatarUrl: data.avatar_url ?? null,
          organizationId: data.organization_id ?? null,
          jobTitle: data.job_title ?? null,
          role: data.role ?? 'VIEWER',
          emailVerified: Boolean(data.email_verified),
          createdAt: data.created_at,
          lastActiveAt: data.last_active_at ?? data.created_at,
        }
      }
      if (error && error.code !== 'PGRST116') throw new AuthError(error.message, 'PROFILE_ERROR')
      await new Promise((r) => setTimeout(r, 450))
    }
    return null
  }

  async signIn(email: string, password: string, remember: boolean): Promise<Profile> {
    if (!remember) {
      // Supabase persists sessions in localStorage by default. For "remember me"
      // semantics the client is configured with persistent storage; the flag is
      // applied by clearing the session when the tab closes in non-remember mode.
      sessionStorage.setItem('industrax.no-persist', '1')
    } else {
      sessionStorage.removeItem('industrax.no-persist')
    }
    const { data, error } = await this.sb.auth.signInWithPassword({ email, password })
    if (error) {
      if (error.message.toLowerCase().includes('email not confirmed')) {
        throw new AuthError('Please verify your email before signing in.', 'EMAIL_UNVERIFIED')
      }
      throw new AuthError(error.message, 'INVALID_CREDENTIALS')
    }
    const profile = data.user ? await this.loadProfile(data.user.id) : null
    if (!profile) throw new AuthError('Your profile is still being provisioned. Try again shortly.', 'PROFILE_MISSING')
    if (!profile.emailVerified) {
      throw new AuthError('Please verify your email address before continuing.', 'EMAIL_UNVERIFIED')
    }
    return profile
  }

  async signUp(input: SignUpInput): Promise<{ requiresVerification: boolean; demoVerificationUrl?: string }> {
    const { data, error } = await this.sb.auth.signUp({
      email: input.email,
      password: input.password,
      options: {
        emailRedirectTo: `${env.appUrl}/verify-email`,
        data: {
          full_name: input.fullName,
          organization_name: input.organizationName,
          job_title: input.jobTitle ?? '',
        },
      },
    })
    if (error) throw new AuthError(error.message, 'SIGNUP_FAILED')
    return { requiresVerification: !data.session }
  }

  async signOut(): Promise<void> {
    await this.sb.auth.signOut()
    sessionStorage.removeItem('industrax.no-persist')
  }

  async resendVerification(email: string): Promise<{ demoVerificationUrl?: string }> {
    const { error } = await this.sb.auth.resend({
      type: 'signup',
      email,
      options: { emailRedirectTo: `${env.appUrl}/verify-email` },
    })
    if (error) throw new AuthError(error.message, 'RESEND_FAILED')
    return {}
  }

  async verifyEmail(): Promise<{ profile: Profile | null; demo?: boolean }> {
    const profile = await this.getCurrentProfile()
    return { profile }
  }

  async requestPasswordReset(email: string): Promise<{ demoResetUrl?: string }> {
    const { error } = await this.sb.auth.resetPasswordForEmail(email, {
      redirectTo: `${env.appUrl}/reset-password`,
    })
    if (error) throw new AuthError(error.message, 'RESET_FAILED')
    return {}
  }

  async resetPassword(_token: string | undefined, password: string): Promise<{ email: string | null }> {
    const { data, error } = await this.sb.auth.updateUser({ password })
    if (error) throw new AuthError(error.message, 'RESET_FAILED')
    return { email: data.user?.email ?? null }
  }

  onChange(handler: () => void): () => void {
    const { data } = this.sb.auth.onAuthStateChange(() => handler())
    return () => data.subscription.unsubscribe()
  }
}
