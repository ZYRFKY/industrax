import { sha256 } from '@/lib/utils'
import { createSeedState, DEMO_STATE_VERSION, type DemoState } from './seed'

export type RepoScope =
  | 'readings'
  | 'alerts'
  | 'incidents'
  | 'devices'
  | 'facilities'
  | 'commands'
  | 'activity'
  | 'notifications'
  | 'members'
  | 'organization'
  | 'all'

const STORAGE_KEY = 'industrax.demo.state.v4'

class DemoStore {
  private static instance: DemoStore | null = null
  private state: DemoState | null = null
  private initPromise: Promise<void> | null = null
  private listeners = new Set<(scope: RepoScope) => void>()
  private persistTimer: number | null = null
  private storageBound = false

  static get(): DemoStore {
    if (!DemoStore.instance) DemoStore.instance = new DemoStore()
    return DemoStore.instance
  }

  async ready(): Promise<void> {
    if (!this.initPromise) {
      this.initPromise = this.init()
    }
    return this.initPromise
  }

  private async init(): Promise<void> {
    const passwordHash = await sha256('Industrax!2026')
    let parsed: DemoState | null = null
    try {
      const raw = localStorage.getItem(STORAGE_KEY)
      if (raw) parsed = JSON.parse(raw) as DemoState
    } catch {
      parsed = null
    }

    const isFresh = parsed && parsed.version === DEMO_STATE_VERSION && parsed.organizations?.length > 0
    if (isFresh) {
      this.state = parsed
    } else {
      this.state = createSeedState(passwordHash)
      this.persistNow()
    }
    this.bindStorage()
  }

  private bindStorage() {
    if (this.storageBound || typeof window === 'undefined') return
    this.storageBound = true
    window.addEventListener('storage', (event) => {
      if (event.key !== STORAGE_KEY || !event.newValue) return
      try {
        this.state = JSON.parse(event.newValue) as DemoState
        this.emit('all')
      } catch {
        /* ignore malformed cross-tab payload */
      }
    })
  }

  get(): DemoState {
    if (!this.state) throw new Error('Demo store is not initialised yet.')
    return this.state
  }

  mutate(scope: RepoScope, fn: (state: DemoState) => void): DemoState {
    const state = this.get()
    fn(state)
    this.schedulePersist()
    this.emit(scope)
    return state
  }

  subscribe(listener: (scope: RepoScope) => void): () => void {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  private emit(scope: RepoScope) {
    this.listeners.forEach((listener) => listener(scope))
  }

  private schedulePersist() {
    if (typeof window === 'undefined') return
    if (this.persistTimer !== null) window.clearTimeout(this.persistTimer)
    this.persistTimer = window.setTimeout(() => this.persistNow(), 200)
  }

  private persistNow() {
    if (!this.state || typeof window === 'undefined') return
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state))
    } catch (error) {
      console.warn('[INDUSTRAX] Demo persistence failed (storage quota?)', error)
    }
  }

  async reset(passwordHash?: string): Promise<void> {
    const hash = passwordHash ?? (await sha256('Industrax!2026'))
    this.state = createSeedState(hash)
    this.persistNow()
    this.emit('all')
  }

  /** Marks email as verified / password updated without exposing tokens. */
  updateCredentialPassword(email: string, passwordHash: string) {
    const credential = this.get().credentials[email]
    if (credential) credential.passwordHash = passwordHash
    this.schedulePersist()
  }
}

export const demoStore = DemoStore.get()
export type { DemoState }
