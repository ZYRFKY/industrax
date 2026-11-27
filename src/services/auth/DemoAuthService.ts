import type { Organization, OrganizationMember, Profile } from '@/lib/types'
import { env } from '@/lib/env'
import { sha256, slugify, uid } from '@/lib/utils'
import { demoStore } from '@/services/demo/store'
import type { DemoState } from '@/services/demo/seed'
import { AuthError, type AuthService, type SignUpInput } from './AuthService'

const SESSION_KEY = 'industrax.auth.session.v1'

interface DemoSession {
  userId: string
  email: string
  remember: boolean
  expiresAt: string
}

function readSession(): DemoSession | null {
  const keys = [localStorage.getItem(SESSION_KEY), sessionStorage.getItem(SESSION_KEY)]
  for (const raw of keys) {
    if (!raw) continue
    try {
      const session = JSON.parse(raw) as DemoSession
      if (new Date(session.expiresAt).getTime() < Date.now()) {
        localStorage.removeItem(SESSION_KEY)
        sessionStorage.removeItem(SESSION_KEY)
        return null
      }
      return session
    } catch {
      /* ignore */
    }
  }
  return null
}

function writeSession(profile: Profile, remember: boolean) {
  const session: DemoSession = {
    userId: profile.id,
    email: profile.email,
    remember,
    expiresAt: new Date(Date.now() + (remember ? 7 : 0.5) * 86_400_000).toISOString(),
  }
  const target = remember ? localStorage : sessionStorage
  target.setItem(SESSION_KEY, JSON.stringify(session))
}

function clearSession() {
  localStorage.removeItem(SESSION_KEY)
  sessionStorage.removeItem(SESSION_KEY)
}

export class DemoAuthService implements AuthService {
  readonly mode = 'demo' as const
  private handlers = new Set<() => void>()

  constructor() {
    window.addEventListener('storage', (event) => {
      if (event.key === SESSION_KEY) this.handlers.forEach((h) => h())
    })
  }

  private notify() {
    this.handlers.forEach((h) => h())
  }

  onChange(handler: () => void): () => void {
    this.handlers.add(handler)
    return () => this.handlers.delete(handler)
  }

  private async store() {
    await demoStore.ready()
    return demoStore
  }

  async getCurrentProfile(): Promise<Profile | null> {
    const store = await this.store()
    const session = readSession()
    if (!session) return null
    return store.get().profiles.find((p) => p.id === session.userId) ?? null
  }

  async signIn(email: string, password: string, remember: boolean): Promise<Profile> {
    const store = await this.store()
    const normalized = email.trim().toLowerCase()
    const credential = store.get().credentials[normalized]
    if (!credential) throw new AuthError('No account found for this email address.', 'INVALID_CREDENTIALS')
    const hash = await sha256(password)
    if (hash !== credential.passwordHash) {
      throw new AuthError('Incorrect email or password.', 'INVALID_CREDENTIALS')
    }
    const profile = store.get().profiles.find((p) => p.id === credential.userId)
    if (!profile) throw new AuthError('Profile not found.', 'PROFILE_MISSING')
    if (!profile.emailVerified) {
      throw new AuthError(
        'Please verify your email address before signing in. Use the demo verification link shown on the verification page.',
        'EMAIL_UNVERIFIED',
      )
    }
    writeSession(profile, remember)
    store.mutate('members', (state) => {
      const member = state.members.find((m) => m.userId === profile.id)
      if (member) member.lastActiveAt = new Date().toISOString()
      profile.lastActiveAt = new Date().toISOString()
    })
    this.notify()
    return profile
  }

  async signUp(input: SignUpInput): Promise<{ requiresVerification: boolean; demoVerificationUrl?: string }> {
    const store = await this.store()
    const email = input.email.trim().toLowerCase()
    if (store.get().credentials[email]) {
      throw new AuthError('An account with this email already exists.', 'EMAIL_IN_USE')
    }
    const passwordHash = await sha256(input.password)
    const orgId = `org_${slugify(input.organizationName) || 'workspace'}_${uid('o').slice(-6)}`
    const userId = uid('usr')
    const now = new Date().toISOString()
    const organization: Organization = {
      id: orgId,
      name: input.organizationName.trim(),
      slug: slugify(input.organizationName),
      plan: 'pilot',
      mode: 'demo',
      createdAt: now,
      settings: {
        defaultWarningAdc: 1800,
        defaultDangerAdc: 2600,
        staleAfterSeconds: 180,
        offlineAfterSeconds: 300,
        commandTimeoutSeconds: 30,
        dataRetentionDays: 90,
        timezone: 'UTC',
        safetyContactEmail: email,
      },
    }
    const profile: Profile = {
      id: userId,
      fullName: input.fullName.trim(),
      email,
      avatarUrl: null,
      organizationId: orgId,
      jobTitle: input.jobTitle?.trim() || 'Organization Administrator',
      role: 'ORG_ADMIN',
      emailVerified: false,
      createdAt: now,
      lastActiveAt: now,
    }
    const member: OrganizationMember = {
      id: uid('mem'),
      organizationId: orgId,
      userId,
      fullName: profile.fullName,
      email,
      jobTitle: profile.jobTitle,
      role: 'ORG_ADMIN',
      status: 'active',
      joinedAt: now,
      lastActiveAt: now,
    }
    const token = uid('verify')
    store.mutate('all', (state: DemoState) => {
      state.organizations.push(organization)
      state.profiles.push(profile)
      state.members.push(member)
      state.credentials[email] = { userId, email, passwordHash }
      state.notificationPrefs[userId] = {
        organizationId: orgId,
        userId,
        inApp: true,
        email: true,
        categories: {
          gas_warning: true,
          gas_danger: true,
          device_offline: true,
          device_recovered: true,
          command: true,
          system: true,
        },
        quietHoursEnabled: false,
        quietHoursStart: '22:00',
        quietHoursEnd: '06:00',
        digest: 'instant',
      }
      state.verificationTokens[token] = {
        userId,
        email,
        expiresAt: new Date(Date.now() + 86_400_000).toISOString(),
      }
    })
    // New organizations start with an empty workspace, not the seeded demo org.
    localStorage.setItem(
      'industrax.pending.verification',
      JSON.stringify({ email, token, createdAt: now }),
    )
    this.notify()
    return {
      requiresVerification: true,
      demoVerificationUrl: `${env.appUrl}/verify-email?token=${token}&demo=1`,
    }
  }

  async signOut(): Promise<void> {
    clearSession()
    this.notify()
  }

  async resendVerification(email: string): Promise<{ demoVerificationUrl?: string }> {
    const store = await this.store()
    const normalized = email.trim().toLowerCase()
    const credential = store.get().credentials[normalized]
    if (!credential) throw new AuthError('No account found for this email address.', 'NOT_FOUND')
    const profile = store.get().profiles.find((p) => p.id === credential.userId)
    if (!profile) throw new AuthError('Profile not found.', 'NOT_FOUND')
    if (profile.emailVerified) throw new AuthError('This email is already verified.', 'ALREADY_VERIFIED')
    const token = uid('verify')
    store.mutate('all', (state) => {
      Object.keys(state.verificationTokens)
        .filter((t) => state.verificationTokens[t].userId === profile.id)
        .forEach((t) => delete state.verificationTokens[t])
      state.verificationTokens[token] = {
        userId: profile.id,
        email: normalized,
        expiresAt: new Date(Date.now() + 86_400_000).toISOString(),
      }
    })
    localStorage.setItem(
      'industrax.pending.verification',
      JSON.stringify({ email: normalized, token, createdAt: new Date().toISOString() }),
    )
    return { demoVerificationUrl: `${env.appUrl}/verify-email?token=${token}&demo=1` }
  }

  async verifyEmail(token?: string): Promise<{ profile: Profile | null; demo?: boolean }> {
    const store = await this.store()
    if (!token) {
      const pendingRaw = localStorage.getItem('industrax.pending.verification')
      if (!pendingRaw) throw new AuthError('Verification token is missing.', 'TOKEN_MISSING')
      token = (JSON.parse(pendingRaw) as { token: string }).token
    }
    const entry = store.get().verificationTokens[token]
    if (!entry) throw new AuthError('This verification link is invalid or has already been used.', 'TOKEN_INVALID')
    if (new Date(entry.expiresAt).getTime() < Date.now()) {
      throw new AuthError('This verification link has expired. Request a new one.', 'TOKEN_EXPIRED')
    }
    let profile: Profile | null = null
    store.mutate('all', (state) => {
      const p = state.profiles.find((x) => x.id === entry.userId)
      if (p) {
        p.emailVerified = true
        profile = p
      }
      delete state.verificationTokens[token!]
    })
    localStorage.removeItem('industrax.pending.verification')
    if (profile) writeSession(profile, true)
    this.notify()
    return { profile, demo: true }
  }

  async requestPasswordReset(email: string): Promise<{ demoResetUrl?: string }> {
    const store = await this.store()
    const normalized = email.trim().toLowerCase()
    const credential = store.get().credentials[normalized]
    if (!credential) {
      // Do not reveal whether the account exists.
      return {}
    }
    const token = uid('reset')
    store.mutate('all', (state) => {
      Object.keys(state.resetTokens)
        .filter((t) => state.resetTokens[t].userId === credential.userId)
        .forEach((t) => delete state.resetTokens[t])
      state.resetTokens[token] = {
        userId: credential.userId,
        expiresAt: new Date(Date.now() + 3_600_000).toISOString(),
      }
    })
    return { demoResetUrl: `${env.appUrl}/reset-password?token=${token}&demo=1` }
  }

  async resetPassword(token: string | undefined, password: string): Promise<{ email: string | null }> {
    const store = await this.store()
    if (!token) throw new AuthError('Reset token is missing.', 'TOKEN_MISSING')
    const entry = store.get().resetTokens[token]
    if (!entry) throw new AuthError('This reset link is invalid or has already been used.', 'TOKEN_INVALID')
    if (new Date(entry.expiresAt).getTime() < Date.now()) {
      throw new AuthError('This reset link has expired.', 'TOKEN_EXPIRED')
    }
    const passwordHash = await sha256(password)
    const profile = store.get().profiles.find((p) => p.id === entry.userId)
    if (!profile) throw new AuthError('Profile not found.', 'PROFILE_MISSING')
    store.mutate('all', (state) => {
      const credential = state.credentials[profile.email]
      if (credential) credential.passwordHash = passwordHash
      delete state.resetTokens[token!]
    })
    clearSession()
    this.notify()
    return { email: profile.email }
  }
}
