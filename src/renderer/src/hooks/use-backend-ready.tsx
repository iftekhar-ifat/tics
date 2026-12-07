import { useEffect, useState } from 'react'
import { useAppStore } from '@/stores/app-store'

export function useBackendReady() {
  const { setAppReady } = useAppStore()
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    const timeout = setTimeout(() => {
      if (!cancelled) setError('Failed to connect to backend')
    }, 15000)

    const markReady = (status: string): void => {
      if (status === 'running' && !cancelled) {
        clearTimeout(timeout)
        setError(null)
        setAppReady(true)
      }
    }

    const unsubscribe = window.api.backend.onStatusChanged((status) => markReady(status.status))
    // The backend may already be running (window reopened from the Dock on macOS, or a reload),
    // in which case no status-change event will arrive.
    window.api.backend.getStatus().then((status) => markReady(status.status))

    return () => {
      cancelled = true
      clearTimeout(timeout)
      unsubscribe()
    }
  }, [setAppReady])

  return { error }
}
