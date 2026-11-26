'use client'

import { useCallback, useEffect, useRef } from 'react'
import { App } from '@capacitor/app'
import { useStore } from '@/lib/store'
import { deepLockPlugin } from '@/lib/deep-lock/plugin'

/** How many rows the UI asks the database for. */
const LEDGER_LIMIT = 200

/** Blocks of attempts are collapsed into one read. */
const EVENT_DEBOUNCE_MS = 1_500

/**
 * Keeps the distraction ledger in sync with the native database.
 *
 * <p>The database is the single source of truth for blocked-app attempts. This
 * hook mirrors it into the store so the UI can render it, and refreshes when:
 * the app mounts, the app returns to the foreground, or an attempt is
 * blocked.</p>
 *
 * <p>Blocked attempts can arrive in bursts (a user flicking between apps), so
 * the event-driven refresh is debounced instead of reading the database once
 * per attempt.</p>
 */
export function useDistractionLedger(): void {
  const setDistractionLedger = useStore((s) => s.setDistractionLedger)
  const requestSequence = useRef(0)
  const debounceTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const disposed = useRef(false)

  const refresh = useCallback(async () => {
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
      return
    }

    const sequence = ++requestSequence.current
    const ledger = await deepLockPlugin.getDistractionLedger(LEDGER_LIMIT)

    // Ignore an older response that completed after a newer request.
    if (disposed.current || sequence !== requestSequence.current) return

    // `available: false` is surfaced as-is: the UI must distinguish "the
    // ledger could not be read" from "there were no distractions".
    setDistractionLedger(ledger)
  }, [setDistractionLedger])

  const scheduleRefresh = useCallback(() => {
    if (debounceTimer.current) clearTimeout(debounceTimer.current)
    debounceTimer.current = setTimeout(() => {
      debounceTimer.current = null
      void refresh()
    }, EVENT_DEBOUNCE_MS)
  }, [refresh])

  useEffect(() => {
    disposed.current = false
    void refresh()

    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') void refresh()
    }
    document.addEventListener('visibilitychange', onVisibilityChange)

    let appStateListener: { remove: () => Promise<void> } | undefined
    void App.addListener('appStateChange', ({ isActive }) => {
      if (isActive) void refresh()
    })
      .then((listener) => {
        if (disposed.current) {
          void listener.remove()
          return
        }
        appStateListener = listener
      })
      .catch(() => {
        // The browser visibility event remains as a fallback.
      })

    // A blocked attempt is a cache-invalidation signal: the database already
    // holds the authoritative row, so the ledger is simply re-read.
    const blockedListener = deepLockPlugin.addListener('blockedAppAttempt', () => {
      scheduleRefresh()
    })

    return () => {
      disposed.current = true
      requestSequence.current += 1
      if (debounceTimer.current) {
        clearTimeout(debounceTimer.current)
        debounceTimer.current = null
      }
      document.removeEventListener('visibilitychange', onVisibilityChange)
      void appStateListener?.remove()
      blockedListener?.remove?.()
    }
  }, [refresh, scheduleRefresh])
}
