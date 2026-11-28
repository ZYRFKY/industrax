export type AlertSoundLevel = 'warning' | 'danger'

type AudioContextWithWebkit = typeof AudioContext & {
  new (): AudioContext
}

const STORAGE_KEY = 'industrax.alert-sound-enabled'
const listeners = new Set<() => void>()
let enabled = readStoredPreference()
let context: AudioContext | null = null
let activeLevel: AlertSoundLevel | null = null
let loopTimer: number | null = null
let loopTimerLevel: AlertSoundLevel | null = null

function readStoredPreference(): boolean {
  if (typeof window === 'undefined') return false
  // Alert audio is safety-related, so it is on for new browsers. A user who
  // explicitly disables it keeps that preference across sessions.
  return window.localStorage.getItem(STORAGE_KEY) !== 'false'
}

function notify() {
  listeners.forEach((listener) => listener())
}

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null
  if (context) return context

  const AudioContextConstructor =
    window.AudioContext ??
    (window as Window & { webkitAudioContext?: AudioContextWithWebkit }).webkitAudioContext
  if (!AudioContextConstructor) return null

  context = new AudioContextConstructor()
  return context
}

function scheduleTone(
  audioContext: AudioContext,
  frequency: number,
  startAt: number,
  duration: number,
  volume: number,
) {
  const oscillator = audioContext.createOscillator()
  const gain = audioContext.createGain()
  oscillator.type = 'square'
  oscillator.frequency.setValueAtTime(frequency, startAt)
  gain.gain.setValueAtTime(0.0001, startAt)
  gain.gain.exponentialRampToValueAtTime(volume, startAt + 0.01)
  gain.gain.exponentialRampToValueAtTime(0.0001, startAt + duration)
  oscillator.connect(gain)
  gain.connect(audioContext.destination)
  oscillator.start(startAt)
  oscillator.stop(startAt + duration + 0.02)
}

function schedulePattern(audioContext: AudioContext, level: AlertSoundLevel) {
  const pattern =
    level === 'danger'
      ? [
          { frequency: 740, duration: 0.18, gap: 0.08 },
          { frequency: 980, duration: 0.18, gap: 0.08 },
          { frequency: 740, duration: 0.28, gap: 0 },
        ]
      : [
          { frequency: 880, duration: 0.14, gap: 0.1 },
          { frequency: 880, duration: 0.14, gap: 0 },
        ]
  const volume = level === 'danger' ? 0.12 : 0.08
  let offset = 0
  const startAt = audioContext.currentTime + 0.02
  pattern.forEach((tone) => {
    scheduleTone(audioContext, tone.frequency, startAt + offset, tone.duration, volume)
    offset += tone.duration + tone.gap
  })
}

function stopLoop() {
  if (loopTimer !== null && typeof window !== 'undefined') {
    window.clearInterval(loopTimer)
  }
  loopTimer = null
  loopTimerLevel = null
}

function playNow(level: AlertSoundLevel) {
  const audioContext = getAudioContext()
  if (!audioContext) return
  if (audioContext.state === 'running') {
    schedulePattern(audioContext, level)
    return
  }
  void audioContext
    .resume()
    .then(() => schedulePattern(audioContext, level))
    .catch(() => {
      // Browsers can still reject audio when permission is unavailable.
    })
}

function startLoop() {
  if (typeof window === 'undefined' || !enabled || !activeLevel || loopTimer !== null) return
  const level = activeLevel
  loopTimerLevel = level
  playNow(level)
  const interval = level === 'danger' ? 1400 : 1900
  loopTimer = window.setInterval(() => {
    if (!enabled || !activeLevel) {
      stopLoop()
      return
    }
    if (activeLevel !== loopTimerLevel) {
      stopLoop()
      startLoop()
      return
    }
    playNow(activeLevel)
  }, interval)
}

export const alertSound = {
  isEnabled() {
    return enabled
  },

  subscribe(listener: () => void) {
    listeners.add(listener)
    return () => listeners.delete(listener)
  },

  setEnabled(next: boolean) {
    enabled = next
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(STORAGE_KEY, String(next))
    }
    if (!next) {
      stopLoop()
      if (context?.state === 'running') void context.suspend()
    }
    notify()

    if (next) {
      this.unlock()
    }
  },

  unlock() {
    const audioContext = getAudioContext()
    if (!audioContext) return
    if (audioContext.state === 'running') {
      if (enabled && activeLevel) startLoop()
      return
    }
    // Must be called from a user gesture (pointer/keyboard interaction) in
    // browsers that enforce autoplay policy.
    void audioContext.resume().then(() => {
      if (enabled && activeLevel) {
        playNow(activeLevel)
        if (loopTimer === null) startLoop()
      }
    }).catch(() => {
      // Audio remains unavailable until the next user interaction.
    })
  },

  syncActiveAlert(level: AlertSoundLevel | null) {
    if (activeLevel === level) {
      if (enabled && level && loopTimer === null) startLoop()
      return
    }
    activeLevel = level
    stopLoop()
    if (enabled && activeLevel) startLoop()
  },

  play(level: AlertSoundLevel) {
    if (enabled) playNow(level)
  },
}
