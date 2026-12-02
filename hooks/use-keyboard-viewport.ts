'use client'

import { useEffect } from 'react'

/**
 * Global keyboard handling for the Android WebView.
 *
 * Two jobs, both driven by the VisualViewport API (the only reliable signal
 * for the software keyboard, especially with edge-to-edge on targetSdk 36):
 *
 * 1. Keeps the focused field visible. When the IME opens/resizes, the focused
 *    input/textarea/select is scrolled to the centre of the viewport — this
 *    works for the page scroller, nested view scrollers AND bottom-sheet
 *    modals, because scrollIntoView walks every scrollable ancestor.
 *
 * 2. Publishes the keyboard height as the CSS custom property `--kb-inset`
 *    (0 when closed) so fixed layouts — bottom sheets, onboarding shell,
 *    floating buttons — can shrink or pad instead of sitting behind the
 *    keyboard.
 *
 * Mount once, in the app shell. No re-renders: everything happens on the DOM.
 */
export function useKeyboardViewport(): void {
  useEffect(() => {
    const root = document.documentElement
    const viewport = typeof window !== 'undefined' ? window.visualViewport : null
    if (!viewport) return

    let rafId = 0
    let scrollTimer: ReturnType<typeof setTimeout> | null = null

    const focusedField = (): HTMLElement | null => {
      const el = document.activeElement as HTMLElement | null
      if (!el || el === document.body) return null
      const tag = el.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return el
      if (el.isContentEditable) return el
      return null
    }

    const applyInset = (): void => {
      // Keyboard height ≈ window height − visible viewport height. Ignore tiny
      // deltas (browser toolbars, rounded corners) so --kb-inset stays 0 unless
      // the keyboard is genuinely up.
      const inset = Math.max(0, window.innerHeight - viewport.height)
      const value = inset > 120 ? Math.round(inset) : 0
      root.style.setProperty('--kb-inset', `${value}px`)
    }

    const revealFocusedField = (): void => {
      const field = focusedField()
      if (!field) return
      if (scrollTimer) clearTimeout(scrollTimer)
      // Wait for the IME animation to settle, then centre the field. The rAF
      // guarantees a second pass after the final viewport geometry is applied.
      scrollTimer = setTimeout(() => {
        rafId = requestAnimationFrame(() => {
          field.scrollIntoView({ block: 'center', behavior: 'smooth' })
        })
      }, 150)
    }

    const onResize = (): void => {
      applyInset()
      revealFocusedField()
    }

    const onFocusIn = (event: FocusEvent): void => {
      const target = event.target as HTMLElement | null
      if (!target) return
      const tag = target.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable) {
        applyInset()
        revealFocusedField()
      }
    }

    applyInset()
    viewport.addEventListener('resize', onResize)
    document.addEventListener('focusin', onFocusIn)

    return () => {
      viewport.removeEventListener('resize', onResize)
      document.removeEventListener('focusin', onFocusIn)
      if (scrollTimer) clearTimeout(scrollTimer)
      if (rafId) cancelAnimationFrame(rafId)
      root.style.removeProperty('--kb-inset')
    }
  }, [])
}
