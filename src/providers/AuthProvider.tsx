import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { Profile } from '@/lib/types'
import { authService, type SignUpInput } from '@/services/auth'

interface AuthContextValue {
  profile: Profile | null
  loading: boolean
  mode: 'demo' | 'live'
  signIn: (email: string, password: string, remember: boolean) => Promise<Profile>
  signUp: (input: SignUpInput) => Promise<{ requiresVerification: boolean; demoVerificationUrl?: string }>
  signOut: () => Promise<void>
  refresh: () => Promise<Profile | null>
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [profile, setProfile] = useState<Profile | null>(null)
  const [loading, setLoading] = useState(true)

  const refresh = useCallback(async () => {
    try {
      const next = await authService.getCurrentProfile()
      setProfile(next)
      return next
    } catch (error) {
      console.warn('[INDUSTRAX] Session refresh failed', error)
      setProfile(null)
      return null
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void refresh()
    const unsubscribe = authService.onChange(() => {
      void refresh()
    })
    return unsubscribe
  }, [refresh])

  const signIn = useCallback(async (email: string, password: string, remember: boolean) => {
    const next = await authService.signIn(email, password, remember)
    setProfile(next)
    return next
  }, [])

  const signUp = useCallback(async (input: SignUpInput) => authService.signUp(input), [])

  const signOut = useCallback(async () => {
    await authService.signOut()
    setProfile(null)
  }, [])

  const value = useMemo<AuthContextValue>(
    () => ({ profile, loading, mode: authService.mode, signIn, signUp, signOut, refresh }),
    [profile, loading, signIn, signUp, signOut, refresh],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth must be used inside AuthProvider')
  return context
}
