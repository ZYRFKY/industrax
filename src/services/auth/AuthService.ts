import type { Profile } from '@/lib/types'

export class AuthError extends Error {
  code: string
  constructor(message: string, code = 'AUTH_ERROR') {
    super(message)
    this.name = 'AuthError'
    this.code = code
  }
}

export interface SignUpInput {
  fullName: string
  email: string
  password: string
  organizationName: string
  jobTitle?: string
}

export interface AuthService {
  readonly mode: 'demo' | 'live'
  getCurrentProfile(): Promise<Profile | null>
  signIn(email: string, password: string, remember: boolean): Promise<Profile>
  signUp(input: SignUpInput): Promise<{ requiresVerification: boolean; demoVerificationUrl?: string }>
  signOut(): Promise<void>
  resendVerification(email: string): Promise<{ demoVerificationUrl?: string }>
  verifyEmail(token?: string): Promise<{ profile: Profile | null; demo?: boolean }>
  requestPasswordReset(email: string): Promise<{ demoResetUrl?: string }>
  resetPassword(token: string | undefined, password: string): Promise<{ email: string | null }>
  onChange(handler: () => void): () => void
}
