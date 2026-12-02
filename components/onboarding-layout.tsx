'use client'

import { cn } from '@/lib/utils'

interface OnboardingLayoutProps {
  /**
   * Full-screen mode fills the viewport with a single scrollable panel.
   * Exactly what the one-page setup uses.
   */
  fullScreen?: boolean
  children: React.ReactNode
}

/**
 * Chrome for the first-run setup screen.
 *
 * Scroll behaviour note: the content wrapper must stay a *block* scroller
 * (`overflow-y-auto` without `flex flex-col`). When it was a flex column the
 * child was a flex item with `flex-shrink: 1`, so it compressed to the
 * container height instead of overflowing — which made the page impossible to
 * scroll. Keep this wrapper free of flex layout.
 */
export function OnboardingLayout({ fullScreen = false, children }: OnboardingLayoutProps) {
  return (
    <div className="fixed inset-0 z-modal-backdrop flex h-[100dvh] w-full flex-col bg-background text-foreground">
      {/* Ambient background */}
      <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
        <div className="absolute -top-[20%] -right-[10%] h-[50%] w-[50%] rounded-full bg-primary/10 blur-[120px]" />
        <div className="absolute top-[40%] -left-[10%] h-[40%] w-[40%] rounded-full bg-secondary/5 blur-[120px]" />
      </div>

      <div
        data-onboarding-scroll
        className={cn(
          'relative min-h-0 flex-1 overflow-y-auto overscroll-contain',
          fullScreen
            ? 'px-5 pt-[max(1.25rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))]'
            : 'px-5 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))]'
        )}
      >
        {fullScreen ? children : <div className="mx-auto max-w-sm pb-4">{children}</div>}
      </div>
    </div>
  )
}
