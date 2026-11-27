import { env } from '@/lib/env'
import type { AuthService } from './AuthService'
import { DemoAuthService } from './DemoAuthService'
import { SupabaseAuthService } from './SupabaseAuthService'

export const authService: AuthService = env.supabaseConfigured
  ? new SupabaseAuthService()
  : new DemoAuthService()

export * from './AuthService'
