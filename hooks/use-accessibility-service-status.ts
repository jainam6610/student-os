'use client'

import { useCallback, useEffect, useRef } from 'react'
import { App } from '@capacitor/app'
import { useStore } from '@/lib/store'
import { deepLockPlugin } from '@/lib/deep-lock/plugin'

const POLL_INTERVAL_MS = 15_000

/**
 * Keeps the in-app accessibility indicator aligned with Android's current
 * service state.
 *
 * <p>The value is intentionally transient: it is never restored from local
 * storage. Checks run on mount, when the app returns to the foreground, and at
 * a low-frequency interval while visible. A failed native read is treated as
 * "unknown", never as "disabled".</p>
 */
export function useAccessibilityServiceStatus(): void {
  const setAccessibilityServiceStatus = useStore(
    (s) => s.setAccessibilityServiceStatus
  )
  const requestSequence = useRef(0)

  const refresh = useCallback(async () => {
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
      return
    }

    const sequence = ++requestSequence.current
    const result = await deepLockPlugin.isAccessibilityServiceEnabled()

    // Ignore an older response that completed after a newer request.
    if (sequence !== requestSequence.current) return

    // An unavailable check is not evidence that the service is disabled.
    // Clear the last-known value so the UI reports "unknown" instead of a
    // potentially stale off/on state.
    setAccessibilityServiceStatus(
      result.status === 'unavailable' ? null : result.enabled,
      result.status === 'unavailable' ? null : result.serviceRunning,
    )
  }, [setAccessibilityServiceStatus])

  useEffect(() => {
    void refresh()

    const interval = window.setInterval(() => {
      void refresh()
    }, POLL_INTERVAL_MS)

    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') void refresh()
    }
    document.addEventListener('visibilitychange', onVisibilityChange)

    let disposed = false
    let appStateListener: { remove: () => Promise<void> } | undefined
    void App.addListener('appStateChange', ({ isActive }) => {
      if (isActive) void refresh()
    })
      .then((listener) => {
        if (disposed) {
          // The listener may resolve after unmount. Remove it immediately
          // instead of retaining a native listener with no owner.
          void listener.remove()
          return
        }
        appStateListener = listener
      })
      .catch(() => {
        // The browser visibility event remains as a fallback.
      })

    return () => {
      disposed = true
      requestSequence.current += 1
      window.clearInterval(interval)
      document.removeEventListener('visibilitychange', onVisibilityChange)
      void appStateListener?.remove()
    }
  }, [refresh])
}
