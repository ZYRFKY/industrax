import { useCallback, useSyncExternalStore } from 'react'
import { alertSound } from '@/lib/alertSound'

export function useAlertSound() {
  const enabled = useSyncExternalStore(
    alertSound.subscribe,
    alertSound.isEnabled,
    () => false,
  )
  const toggle = useCallback(() => {
    alertSound.setEnabled(!alertSound.isEnabled())
  }, [])
  const test = useCallback(() => {
    alertSound.test()
  }, [])

  return { enabled, toggle, test }
}
