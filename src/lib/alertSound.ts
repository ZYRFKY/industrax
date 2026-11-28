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
const nativeAudio = new Map<AlertSoundLevel, HTMLAudioElement>()
const nativeAudioUrls = new Map<AlertSoundLevel, string>()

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

function writeWavString(view: DataView, offset: number, value: string) {
  for (let index = 0; index < value.length; index += 1) {
    view.setUint8(offset + index, value.charCodeAt(index))
  }
}

/**
 * Generates a small local WAV file instead of fetching an audio asset. This
 * keeps the alarm available on Vercel even when the browser blocks Web Audio
 * until the first user gesture.
 */
function createNativeAudioUrl(level: AlertSoundLevel): string | null {
  if (typeof window === 'undefined' || typeof Blob === 'undefined' || !URL.createObjectURL) return null
  const pattern =
    level === 'danger'
      ? [
          { frequency: 740, duration: 0.22, gap: 0.08 },
          { frequency: 980, duration: 0.22, gap: 0.08 },
          { frequency: 740, duration: 0.34, gap: 0 },
        ]
      : [
          { frequency: 880, duration: 0.2, gap: 0.1 },
          { frequency: 880, duration: 0.2, gap: 0 },
        ]
  const sampleRate = 44_100
  const totalDuration = pattern.reduce((sum, tone) => sum + tone.duration + tone.gap, 0)
  const sampleCount = Math.ceil(totalDuration * sampleRate)
  const buffer = new ArrayBuffer(44 + sampleCount * 2)
  const view = new DataView(buffer)
  const dataSize = sampleCount * 2

  writeWavString(view, 0, 'RIFF')
  view.setUint32(4, 36 + dataSize, true)
  writeWavString(view, 8, 'WAVE')
  writeWavString(view, 12, 'fmt ')
  view.setUint32(16, 16, true)
  view.setUint16(20, 1, true)
  view.setUint16(22, 1, true)
  view.setUint32(24, sampleRate, true)
  view.setUint32(28, sampleRate * 2, true)
  view.setUint16(32, 2, true)
  view.setUint16(34, 16, true)
  writeWavString(view, 36, 'data')
  view.setUint32(40, dataSize, true)

  for (let sample = 0; sample < sampleCount; sample += 1) {
    const time = sample / sampleRate
    let elapsed = 0
    let frequency = 0
    let toneTime = 0
    let toneDuration = 0

    for (const tone of pattern) {
      if (time >= elapsed && time < elapsed + tone.duration) {
        frequency = tone.frequency
        toneTime = time - elapsed
        toneDuration = tone.duration
        break
      }
      elapsed += tone.duration + tone.gap
    }

    const fade = frequency
      ? Math.min(1, toneTime / 0.012, (toneDuration - toneTime) / 0.012)
      : 0
    const sampleValue = frequency
      ? Math.sin(2 * Math.PI * frequency * toneTime) * 0.82 * Math.max(0, fade)
      : 0
    view.setInt16(44 + sample * 2, Math.max(-1, Math.min(1, sampleValue)) * 0x7fff, true)
  }

  const url = URL.createObjectURL(new Blob([buffer], { type: 'audio/wav' }))
  nativeAudioUrls.set(level, url)
  return url
}

function getNativeAudio(level: AlertSoundLevel): HTMLAudioElement | null {
  if (typeof window === 'undefined') return null
  const existing = nativeAudio.get(level)
  if (existing) return existing
  const url = nativeAudioUrls.get(level) ?? createNativeAudioUrl(level)
  if (!url) return null
  const audio = new Audio(url)
  audio.preload = 'auto'
  audio.volume = 1
  audio.setAttribute('playsinline', 'true')
  nativeAudio.set(level, audio)
  return audio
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
  const volume = level === 'danger' ? 0.34 : 0.26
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
  nativeAudio.forEach((audio) => {
    audio.pause()
    audio.currentTime = 0
  })
}

function playNow(level: AlertSoundLevel) {
  const native = getNativeAudio(level)
  if (native) {
    native.currentTime = 0
    const playPromise = native.play()
    if (playPromise) {
      void playPromise.catch(() => {
        // Fall through to Web Audio when native playback is blocked.
        playWithAudioContext(level)
      })
      return
    }
    return
  }
  playWithAudioContext(level)
}

function playWithAudioContext(level: AlertSoundLevel) {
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
    // Start the native fallback directly from the user gesture. This is
    // important when Web Audio reports "running" but HTML media is still
    // waiting for an interaction to unlock playback.
    if (enabled && activeLevel) {
      if (loopTimer === null) startLoop()
      else playNow(activeLevel)
    }
    if (!audioContext) return
    if (audioContext.state === 'running') {
      return
    }
    // Must be called from a user gesture (pointer/keyboard interaction) in
    // browsers that enforce autoplay policy.
    void audioContext.resume().then(() => {
      if (enabled && activeLevel && loopTimer === null) startLoop()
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

  test() {
    if (enabled) playNow('warning')
  },
}
