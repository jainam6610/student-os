import { useStore } from '@/lib/store'
import {
  emptyDistractionLedger,
  normalizeDistractionLedger,
  type DistractionLedger,
} from './ledger'

function ensureDisclosureAccepted(): boolean {
  const { prominentDisclosureAccepted } = useStore.getState()
  if (!prominentDisclosureAccepted) {
    console.error('Attempted permission request before disclosure shown')
    return false
  }
  return true
}

export interface ForegroundAppEvent {
  packageName: string
  appName: string
}

export interface BlockedAppEvent {
  packageName: string
  appName: string
  timestamp: number
  /** The focus session the attempt belongs to; empty when there was none. */
  sessionId?: string
}

/**
 * The ledger types live in `./ledger` so the store can use them without
 * importing this module (which depends on the store).
 */
export type {
  DistractionAppStat,
  DistractionHourStat,
  DistractionLedger,
  DistractionLedgerEntry,
} from './ledger'
export {
  emptyDistractionLedger,
  normalizeDistractionLedger,
  normalizeLedgerEntry,
} from './ledger'

export type AccessibilityServiceCheckStatus = 'enabled' | 'disabled' | 'unavailable'

export interface AccessibilityServiceStatus {
  /** True only when Android authoritatively reports this exact service enabled. */
  enabled: boolean
  /** True only while the native AccessibilityService instance is bound. */
  serviceRunning: boolean
  /** `unavailable` means the check failed; it must not be treated as disabled. */
  status: AccessibilityServiceCheckStatus
  checkedAt: number
  error?: string
}

export interface DeepLockStatus {
  /** `null` means the current Android state could not be read reliably. */
  accessibilityEnabled: boolean | null
  accessibilityStatus: AccessibilityServiceCheckStatus
  accessibilityCheckedAt?: number
  accessibilityError?: string
  usageAccessGranted: boolean
  notificationPermissionGranted: boolean
  dndGranted: boolean
  batteryOptimizationIgnored: boolean
  serviceRunning: boolean
  sessionActive: boolean
  sessionState: string
  todayFocusMs: number
  todayDistractions: number
  totalFocusMs: number
  sessionContext?: {
    elapsedMinutes: number
    remainingMinutes: number
    totalMinutes: number
    interruptionCount: number
    streak: number
  }
}

type AccessibilityStatusInput = Partial<AccessibilityServiceStatus> | null | undefined
type DeepLockAccessibilityInput = Partial<
  Pick<DeepLockStatus, 'accessibilityEnabled' | 'accessibilityStatus' | 'accessibilityCheckedAt'>
> | null | undefined

/** Normalizes the dedicated native permission response without losing `unavailable`. */
export function normalizeAccessibilityServiceStatus(
  result: AccessibilityStatusInput,
): AccessibilityServiceStatus {
  const rawStatus = result?.status
  const status: AccessibilityServiceCheckStatus =
    rawStatus === 'enabled' || rawStatus === 'disabled' || rawStatus === 'unavailable'
      ? rawStatus
      : result?.enabled === true
        ? 'enabled'
        : 'disabled'

  return {
    enabled: status === 'enabled',
    serviceRunning: result?.serviceRunning === true,
    status,
    checkedAt: typeof result?.checkedAt === 'number' ? result.checkedAt : Date.now(),
    ...(typeof result?.error === 'string' ? { error: result.error } : {}),
  }
}

/** Normalizes the aggregate status response; unavailable is never a false "off". */
export function normalizeDeepLockAccessibilityStatus(
  result: DeepLockAccessibilityInput,
): Pick<DeepLockStatus, 'accessibilityEnabled' | 'accessibilityStatus' | 'accessibilityCheckedAt'> {
  const rawStatus = result?.accessibilityStatus
  const status: AccessibilityServiceCheckStatus =
    rawStatus === 'enabled' || rawStatus === 'disabled' || rawStatus === 'unavailable'
      ? rawStatus
      : result?.accessibilityEnabled === true
        ? 'enabled'
        : result?.accessibilityEnabled === false
          ? 'disabled'
          : 'unavailable'

  return {
    accessibilityEnabled: status === 'unavailable' ? null : status === 'enabled',
    accessibilityStatus: status,
    accessibilityCheckedAt: typeof result?.accessibilityCheckedAt === 'number'
      ? result.accessibilityCheckedAt
      : Date.now(),
  }
}

export interface InstalledApp {
  packageName: string
  appName: string
  isSystemApp: boolean
  /** `data:image/webp;base64,…` icon. Only present when requested via `withIcons`. */
  icon?: string
}

export interface ScreenTimeUsage {
  granted: boolean
  days: Array<{ date: string; screenTimeMs: number }>
  apps: Array<{ packageName: string; appName: string; todayMs: number; weekMs: number; previousWeekMs: number }>
}

export interface NativeSessionState {
  hasActiveSession: boolean
  sessionId?: string
  status?: string
  startTime?: number
  endTime?: number
  plannedDuration?: number
  totalPausedDuration?: number
  version?: number
  remainingMs?: number
  actualDurationMs?: number
  streak?: number
}

export interface SessionCompletedEvent {
  sessionId: string
  actualDurationMs: number
  plannedDuration: number
  streak: number
}

/**
 * 'deep-lock' → standard session blocking, 'hardcore' → strict.
 * 'break' → break session: only always/break-blocked apps are enforced.
 */
export type DeepLockMode = 'deep-lock' | 'hardcore' | 'break'

export interface DeepLockPluginInterface {
  startDeepLock(whitelist: string[], mode?: DeepLockMode, durationMinutes?: number, strict?: boolean, breakBlockedPackages?: string[]): Promise<{ success: boolean; error?: string; sessionId?: string; endTime?: number; startTime?: number }>
  stopDeepLock(): Promise<{ success: boolean; error?: string }>
  setMode(mode: 'deep-lock' | 'hardcore'): Promise<void>
  updateWhitelist(whitelist: string[]): Promise<{ success: boolean; error?: string }>
  isAccessibilityServiceEnabled(): Promise<AccessibilityServiceStatus>
  openAccessibilitySettings(): Promise<void>
  setProminentDisclosureAccepted(accepted: boolean): Promise<void>
  requestScreenPinning(): Promise<void>
  getCurrentForegroundApp(): Promise<{ packageName: string }>
  isServiceRunning(): Promise<{ running: boolean }>
  addListener(event: 'foregroundAppChanged', handler: (event: ForegroundAppEvent) => void): { remove: () => void }
  addListener(event: 'blockedAppAttempt', handler: (event: BlockedAppEvent) => void): { remove: () => void }
  addListener(event: 'sessionCompleted', handler: (event: SessionCompletedEvent) => void): { remove: () => void }
  // New permission methods
  isDndAccessGranted(): Promise<{ granted: boolean }>
  openDndSettings(): Promise<void>
  enableDnd(): Promise<{ success: boolean; error?: string }>
  disableDnd(): Promise<{ success: boolean; error?: string }>
  isBatteryOptimizationIgnored(): Promise<{ ignored: boolean }>
  requestIgnoreBatteryOptimization(): Promise<void>
  openBatteryOptimizationSettings(): Promise<void>
  // Onboarding sync methods
  setOnboardingComplete(): Promise<{ success: boolean }>
  setTheme(theme: string, accentColor?: string): Promise<{ success: boolean }>
  getTheme(): Promise<{ theme: string; accentColor: string }>
  getOnboardingConfig(): Promise<{ onboardingCompleted: boolean; theme: string; accentColor: string }>
  // Focus timer sync
  pauseDeepLock(): Promise<{ success: boolean; remainingMs?: number }>
  resumeDeepLock(): Promise<{ success: boolean; endTime?: number; totalPausedDuration?: number }>
  // Session state
  getSessionState(): Promise<NativeSessionState>
  consumePendingCompletion(): Promise<{ completions: SessionCompletedEvent[] }>
  getMonotonicClock(): Promise<{ elapsedRealtime: number; currentTimeMillis: number }>
  forceComplete(): Promise<{ success: boolean }>
  forceStop(): Promise<{ success: boolean }>
  // App management
  openAppManagement(): Promise<{ success: boolean; error?: string }>
  // Installed apps (onboarding checklist / app picker)
  getInstalledApps(options?: { withIcons?: boolean }): Promise<{ apps: InstalledApp[] }>
  // Notification permission
  isNotificationPermissionGranted(): Promise<{ granted: boolean }>
  requestNotificationPermission(): Promise<{ granted: boolean; deniedPermanently?: boolean }>
  openNotificationSettings(): Promise<void>
  // Full-screen intent permission (A14+)
  checkFullScreenIntent(): Promise<{ granted: boolean }>
  // Usage Access permission
  isUsageAccessGranted(): Promise<{ granted: boolean }>
  openUsageAccessSettings(): Promise<void>
  getScreenTimeUsage(): Promise<ScreenTimeUsage>
  // Data clearing
  clearAllData(): Promise<{ success: boolean; error?: string }>
  // Combined status
  getDeepLockStatus(): Promise<DeepLockStatus>
  /** The blocked-app history, read from the native database. */
  getDistractionLedger(limit?: number): Promise<DistractionLedger>
  // Break-time blocking & Always-blocked apps
  updateAlwaysBlockedList(packages: string[]): Promise<{ success: boolean; error?: string }>
  updateBreakBlockedList(packages: string[]): Promise<{ success: boolean; error?: string }>
  /** Session-only blocklist (blocked while a focus session runs, allowed outside one). */
  updateSessionBlockedList(packages: string[]): Promise<{ success: boolean; error?: string }>
  setBreakBlockingEnabled(enabled: boolean): Promise<{ success: boolean }>
  setContentFilters(filters: { blockShorts: boolean; blockReels: boolean; blockTikTok?: boolean; blockSnapchat?: boolean; youtubeStudyMode?: boolean; blockAdultUrls: boolean; blockedWebsites?: string[]; shortFormAllowance?: number }): Promise<{ success: boolean }>
  getContentFilters(): Promise<{ success: boolean; blockShorts: boolean; blockReels: boolean; blockTikTok: boolean; blockSnapchat: boolean; youtubeStudyMode: boolean; blockAdultUrls: boolean; blockedWebsites: string[]; shortFormAllowance: number; checkInEnabled: boolean; serviceRunning: boolean }>
  setCheckInEnabled(enabled: boolean): Promise<{ success: boolean }>
  setYoutubeStudyMode(enabled: boolean): Promise<{ success: boolean }>
  openStudyYouTube(): Promise<{ success: boolean; error?: string }>
  getAlwaysBlockedList(): Promise<{ packages: string[] }>
  getSessionBlockedList(): Promise<{ packages: string[]; success: boolean }>
  getBreakBlockedList(): Promise<{ packages: string[] }>
}

type EventHandler = (data: any) => void

let eventListeners: Map<string, Set<EventHandler>> = new Map()
let nativeListeners: Map<string, { remove: () => void }> = new Map()
let nativePluginPromise: Promise<any> | null = null
let nativePlugin: any = null

async function getNativePlugin(): Promise<any> {
  if (nativePlugin) return nativePlugin
  if (nativePluginPromise) return nativePluginPromise
  nativePluginPromise = (async () => {
    try {
      const { registerPlugin, Capacitor } = await import('@capacitor/core')
      if (!Capacitor.isNativePlatform()) return null
      const rawPlugin = registerPlugin('DeepLock') as object
      nativePlugin = new Proxy(rawPlugin, {
        get(target, prop, receiver) {
          if (prop === 'then') return undefined
          return Reflect.get(target, prop, receiver)
        },
      })
      return nativePlugin
    } catch {
      return null
    }
  })()
  return nativePluginPromise
}

/**
 * Focus minutes already recorded in the store, in milliseconds.
 *
 * The native session manager only knows about the *current* session, so its
 * `todayFocusMs` / `totalFocusMs` cannot be a real aggregate. The store owns the
 * full session history, so today/total are derived from it and the in-flight
 * session (which is not yet in the store) is added separately by the caller.
 */
function recordedFocusMs(): { todayMs: number; totalMs: number } {
  try {
    const sessions = useStore.getState().focusSessions
    if (!Array.isArray(sessions)) return { todayMs: 0, totalMs: 0 }

    const startOfToday = new Date()
    startOfToday.setHours(0, 0, 0, 0)
    const todayStart = startOfToday.getTime()

    let todayMinutes = 0
    let totalMinutes = 0
    for (const session of sessions) {
      if (!session || session.type === 'break') continue
      const minutes = typeof session.duration === 'number' && session.duration > 0 ? session.duration : 0
      if (minutes <= 0) continue
      totalMinutes += minutes
      const end = session.endTime ?? session.startTime
      const when = end instanceof Date ? end : new Date(end as unknown as string)
      if (!Number.isNaN(when.getTime()) && when.getTime() >= todayStart) {
        todayMinutes += minutes
      }
    }
    return { todayMs: Math.round(todayMinutes * 60_000), totalMs: Math.round(totalMinutes * 60_000) }
  } catch {
    return { todayMs: 0, totalMs: 0 }
  }
}

export const deepLockPlugin: DeepLockPluginInterface = {
  async startDeepLock(whitelist: string[], mode?: DeepLockMode, durationMinutes?: number, strict?: boolean, breakBlockedPackages?: string[]): Promise<{ success: boolean; error?: string; sessionId?: string; endTime?: number; startTime?: number }> {
    const plugin = await getNativePlugin()
    if (!plugin) return { success: false, error: 'Not on native Android platform' }

    try {
      const result = await plugin.startDeepLock({ whitelist, mode, durationMinutes, strict: !!strict, breakBlockedPackages: breakBlockedPackages || [] })
      // Never default to true: native refuses to arm when the accessibility
      // service is not bound, and that refusal must reach the UI.
      return { success: result?.success === true, error: result?.error, sessionId: result?.sessionId, endTime: result?.endTime, startTime: result?.startTime }
    } catch (e: any) {
      return { success: false, error: e.message || 'Unknown error' }
    }
  },

  async setMode(mode: 'deep-lock' | 'hardcore'): Promise<void> {
    const plugin = await getNativePlugin()
    if (!plugin) return
    try { await plugin.setMode({ mode }) } catch { /* silent */ }
  },

  async stopDeepLock(): Promise<{ success: boolean; error?: string }> {
    const plugin = await getNativePlugin()
    if (!plugin) return { success: false, error: 'Not on native Android platform' }
    try {
      const result = await plugin.stopDeepLock()
      return { success: result?.success === true, error: result?.error }
    } catch (e: any) {
      return { success: false, error: e.message || 'Unknown error' }
    }
  },

  async updateWhitelist(whitelist: string[]): Promise<{ success: boolean; error?: string }> {
    const plugin = await getNativePlugin()
    if (!plugin) return { success: false, error: 'Not on native Android platform' }
    try {
      const result = await plugin.updateWhitelist({ whitelist })
      return { success: result?.success === true, error: result?.error }
    } catch (e: any) {
      return { success: false, error: e.message || 'Unknown error' }
    }
  },

  async isAccessibilityServiceEnabled(): Promise<AccessibilityServiceStatus> {
    const plugin = await getNativePlugin()
    if (!plugin) {
      return {
        enabled: false,
        serviceRunning: false,
        status: 'unavailable',
        checkedAt: Date.now(),
      }
    }
    try {
      const result = await plugin.isAccessibilityServiceEnabled()
      return normalizeAccessibilityServiceStatus(result)
    } catch (error: any) {
      return {
        enabled: false,
        serviceRunning: false,
        status: 'unavailable',
        checkedAt: Date.now(),
        error: error?.message || 'Unable to read accessibility service status',
      }
    }
  },

  async openAccessibilitySettings(): Promise<void> {
    if (!ensureDisclosureAccepted()) return
    const plugin = await getNativePlugin()
    if (!plugin) return
    try {
      await plugin.setProminentDisclosureAccepted({ accepted: true })
      await plugin.openAccessibilitySettings()
    } catch { /* silent */ }
  },

  async setProminentDisclosureAccepted(accepted: boolean): Promise<void> {
    const plugin = await getNativePlugin()
    if (!plugin) return
    try { await plugin.setProminentDisclosureAccepted({ accepted }) } catch { /* silent */ }
  },

  async requestScreenPinning(): Promise<void> {
    const plugin = await getNativePlugin()
    if (!plugin) return
    try { await plugin.requestScreenPinning() } catch { /* silent */ }
  },

  async getCurrentForegroundApp(): Promise<{ packageName: string }> {
    const plugin = await getNativePlugin()
    if (!plugin) return { packageName: '' }
    try { return await plugin.getCurrentForegroundApp() } catch { return { packageName: '' } }
  },

  async isServiceRunning(): Promise<{ running: boolean }> {
    const plugin = await getNativePlugin()
    if (!plugin) return { running: false }
    try { return await plugin.isServiceRunning() } catch { return { running: false } }
  },

  async isDndAccessGranted(): Promise<{ granted: boolean }> {
    const plugin = await getNativePlugin()
    if (!plugin) return { granted: false }
    try { return await plugin.isDndAccessGranted() } catch { return { granted: false } }
  },

  async openDndSettings(): Promise<void> {
    const plugin = await getNativePlugin()
    if (!plugin) return
    try { await plugin.openDndSettings() } catch { /* silent */ }
  },

  async enableDnd(): Promise<{ success: boolean; error?: string }> {
    const plugin = await getNativePlugin()
    if (!plugin) return { success: false, error: 'Not on native platform' }
    try { return await plugin.enableDnd() } catch (e: any) { return { success: false, error: e.message } }
  },

  async disableDnd(): Promise<{ success: boolean; error?: string }> {
    const plugin = await getNativePlugin()
    if (!plugin) return { success: false, error: 'Not on native platform' }
    try { return await plugin.disableDnd() } catch (e: any) { return { success: false, error: e.message } }
  },

  async isBatteryOptimizationIgnored(): Promise<{ ignored: boolean }> {
    const plugin = await getNativePlugin()
    if (!plugin) return { ignored: true }
    try { return await plugin.isBatteryOptimizationIgnored() } catch { return { ignored: false } }
  },

  async requestIgnoreBatteryOptimization(): Promise<void> {
    const plugin = await getNativePlugin()
    if (!plugin) return
    try { await plugin.requestIgnoreBatteryOptimization() } catch { /* silent */ }
  },

  async openBatteryOptimizationSettings(): Promise<void> {
    const plugin = await getNativePlugin()
    if (!plugin) return
    try { await plugin.openBatteryOptimizationSettings() } catch { /* silent */ }
  },

  async setOnboardingComplete(): Promise<{ success: boolean }> {
    const plugin = await getNativePlugin()
    if (!plugin) return { success: false }
    try {
      const result = await plugin.setOnboardingComplete({ complete: true })
      return { success: result.success ?? true }
    } catch { return { success: false } }
  },

  async setTheme(theme: string, accentColor?: string): Promise<{ success: boolean }> {
    const plugin = await getNativePlugin()
    if (!plugin) return { success: false }
    try {
      const result = await plugin.setTheme({ theme, accentColor: accentColor ?? 'purple' })
      return { success: result.success ?? true }
    } catch { return { success: false } }
  },

  async getTheme(): Promise<{ theme: string; accentColor: string }> {
    const plugin = await getNativePlugin()
    if (!plugin) return { theme: 'system', accentColor: 'purple' }
    try { return await plugin.getTheme() } catch { return { theme: 'system', accentColor: 'purple' } }
  },

  async getOnboardingConfig(): Promise<{ onboardingCompleted: boolean; theme: string; accentColor: string }> {
    const plugin = await getNativePlugin()
    if (!plugin) return { onboardingCompleted: false, theme: 'system', accentColor: 'purple' }
    try { return await plugin.getOnboardingConfig() } catch { return { onboardingCompleted: false, theme: 'system', accentColor: 'purple' } }
  },

  async pauseDeepLock(): Promise<{ success: boolean; remainingMs?: number }> {
    const plugin = await getNativePlugin()
    if (!plugin) return { success: false }
    try {
      const result = await plugin.pauseDeepLock()
      return { success: true, remainingMs: result.remainingMs }
    } catch { return { success: false } }
  },

  async resumeDeepLock(): Promise<{ success: boolean; endTime?: number; totalPausedDuration?: number }> {
    const plugin = await getNativePlugin()
    if (!plugin) return { success: false }
    try {
      const result = await plugin.resumeDeepLock()
      return { success: true, endTime: result.endTime, totalPausedDuration: result.totalPausedDuration }
    } catch { return { success: false } }
  },

  async getSessionState(): Promise<NativeSessionState> {
    const plugin = await getNativePlugin()
    if (!plugin) return { hasActiveSession: false }
    try { return await plugin.getSessionState() } catch { return { hasActiveSession: false } }
  },

  async consumePendingCompletion(): Promise<{ completions: SessionCompletedEvent[] }> {
    const plugin = await getNativePlugin()
    if (!plugin?.consumePendingCompletion) return { completions: [] }
    try {
      const r = await plugin.consumePendingCompletion()
      return { completions: Array.isArray(r?.completions) ? r.completions : [] }
    } catch { return { completions: [] } }
  },

  async getMonotonicClock(): Promise<{ elapsedRealtime: number; currentTimeMillis: number }> {
    const plugin = await getNativePlugin()
    if (!plugin) return { elapsedRealtime: 0, currentTimeMillis: 0 }
    try { return await plugin.getMonotonicClock() } catch { return { elapsedRealtime: 0, currentTimeMillis: 0 } }
  },

  async forceComplete(): Promise<{ success: boolean }> {
    const plugin = await getNativePlugin()
    if (!plugin) return { success: false }
    try { return await plugin.forceComplete() } catch { return { success: false } }
  },

  async forceStop(): Promise<{ success: boolean }> {
    const plugin = await getNativePlugin()
    if (!plugin) return { success: false }
    try { return await plugin.forceStop() } catch { return { success: false } }
  },

  async isNotificationPermissionGranted(): Promise<{ granted: boolean }> {
    const plugin = await getNativePlugin()
    if (!plugin) return { granted: true }
    try { return await plugin.isNotificationPermissionGranted() } catch { return { granted: false } }
  },

  async requestNotificationPermission(): Promise<{ granted: boolean; deniedPermanently?: boolean }> {
    const plugin = await getNativePlugin()
    if (!plugin) return { granted: true }
    try { return await plugin.requestNotificationPermission() } catch { return { granted: false } }
  },

  async openNotificationSettings(): Promise<void> {
    const plugin = await getNativePlugin()
    if (!plugin) return
    try { await plugin.openNotificationSettings() } catch { /* silent */ }
  },

  async checkFullScreenIntent(): Promise<{ granted: boolean }> {
    // Web / unsupported: treat as granted so no UI nags.
    const plugin = await getNativePlugin()
    if (!plugin) return { granted: true }
    try { return await plugin.checkFullScreenIntent() } catch { return { granted: true } }
  },

  async isUsageAccessGranted(): Promise<{ granted: boolean }> {
    const plugin = await getNativePlugin()
    if (!plugin) return { granted: false }
    try { return await plugin.isUsageAccessGranted() } catch { return { granted: false } }
  },

  async openUsageAccessSettings(): Promise<void> {
    // ponytail: Usage Access has its own Android settings screen and its own
    // grant journey. Only the Accessibility Service routes through the
    // disclosure gate — do not gate this on prominentDisclosureAccepted.
    const plugin = await getNativePlugin()
    if (!plugin) return
    try { await plugin.openUsageAccessSettings() } catch { /* silent */ }
  },

  async getScreenTimeUsage(): Promise<ScreenTimeUsage> {
    const plugin = await getNativePlugin()
    if (!plugin) return { granted: false, days: [], apps: [] }
    try {
      const result = await plugin.getScreenTimeUsage()
      return {
        granted: result?.granted === true,
        days: Array.isArray(result?.days) ? result.days : [],
        apps: Array.isArray(result?.apps) ? result.apps : [],
      }
    } catch { return { granted: false, days: [], apps: [] } }
  },

  async clearAllData(): Promise<{ success: boolean; error?: string }> {
    const plugin = await getNativePlugin()
    if (!plugin) return { success: false, error: 'Not on native platform' }
    try {
      return await plugin.clearAllData()
    } catch (e: any) {
      return { success: false, error: e?.message ?? 'Failed to clear native data' }
    }
  },

  async openAppManagement(): Promise<{ success: boolean; error?: string }> {
    const plugin = await getNativePlugin()
    if (!plugin) return { success: false, error: 'Not on native platform' }
    try { return await plugin.openAppManagement() } catch (e: any) { return { success: false, error: e.message } }
  },

  async getInstalledApps(options?: { withIcons?: boolean }): Promise<{ apps: InstalledApp[] }> {
    const plugin = await getNativePlugin()
    if (!plugin?.getInstalledApps) return { apps: [] }
    try {
      const res = await plugin.getInstalledApps({ withIcons: options?.withIcons === true })
      return { apps: Array.isArray(res?.apps) ? res.apps : [] }
    } catch { return { apps: [] } }
  },

  async getDeepLockStatus(): Promise<DeepLockStatus> {
    const unavailableStatus = (): DeepLockStatus => {
      // Even when the native side cannot be read, the store's recorded focus
      // history is still valid — don't report a real total as zero.
      const recorded = recordedFocusMs()
      return {
        accessibilityEnabled: null,
        accessibilityStatus: 'unavailable',
        accessibilityCheckedAt: Date.now(),
        usageAccessGranted: false,
        notificationPermissionGranted: true,
        dndGranted: false,
        batteryOptimizationIgnored: true,
        serviceRunning: false,
        sessionActive: false,
        sessionState: 'idle',
        todayFocusMs: recorded.todayMs,
        todayDistractions: 0,
        totalFocusMs: recorded.totalMs,
      }
    }

    const plugin = await getNativePlugin()
    if (!plugin) return unavailableStatus()

    try {
      const result = await plugin.getDeepLockStatus()

      // The native status only knows about the current session, so its focus
      // totals are single-session values. Rebuild them from the store's session
      // history and add the in-flight session so "today" / "all time" are true
      // aggregates instead of the planned length of whatever is running.
      const recorded = recordedFocusMs()
      const liveMs =
        result.sessionState === 'active'
          ? Math.max(0, typeof result.todayFocusMs === 'number' ? result.todayFocusMs : 0)
          : result.sessionState === 'paused' && result.sessionContext
            ? Math.max(0, (result.sessionContext.elapsedMinutes || 0) * 60_000)
            : 0

      return {
        ...result,
        ...normalizeDeepLockAccessibilityStatus(result),
        todayFocusMs: recorded.todayMs + liveMs,
        totalFocusMs: recorded.totalMs + liveMs,
      }
    } catch {
      return unavailableStatus()
    }
  },

  /**
   * Reads the blocked-app history from the native database.
   *
   * The database is the only place blocked-app attempts are recorded, so the
   * UI reads the history here instead of keeping a second copy in web
   * storage. On any failure the ledger is reported as unavailable — never as
   * an empty-but-valid ledger, which would look like "no distractions".
   */
  async getDistractionLedger(limit?: number): Promise<DistractionLedger> {
    const plugin = await getNativePlugin()
    if (!plugin?.getDistractionLedger) return emptyDistractionLedger()
    try {
      const result = await plugin.getDistractionLedger(
        typeof limit === 'number' ? { limit } : undefined,
      )
      return normalizeDistractionLedger(result)
    } catch {
      return emptyDistractionLedger()
    }
  },

  async updateAlwaysBlockedList(packages: string[]): Promise<{ success: boolean; error?: string }> {    const plugin = await getNativePlugin()
    if (!plugin) return { success: false, error: 'Not on native platform' }
    try {
      const res = await plugin.updateAlwaysBlockedList({ packages })
      return { success: res?.success ?? true }
    } catch (e: any) {
      return { success: false, error: e?.message }
    }
  },

  async updateBreakBlockedList(packages: string[]): Promise<{ success: boolean; error?: string }> {
    const plugin = await getNativePlugin()
    if (!plugin) return { success: false, error: 'Not on native platform' }
    try {
      const res = await plugin.updateBreakBlockedList({ packages })
      return { success: res?.success ?? true }
    } catch (e: any) {
      return { success: false, error: e?.message }
    }
  },

  async updateSessionBlockedList(packages: string[]): Promise<{ success: boolean; error?: string }> {
    const plugin = await getNativePlugin()
    if (!plugin) return { success: false, error: 'Not on native platform' }
    try {
      const res = await plugin.updateSessionBlockedList({ packages })
      return { success: res?.success ?? true }
    } catch (e: any) {
      return { success: false, error: e?.message }
    }
  },

  async setContentFilters(filters: { blockShorts: boolean; blockReels: boolean; blockTikTok?: boolean; blockSnapchat?: boolean; youtubeStudyMode?: boolean; blockAdultUrls: boolean; blockedWebsites?: string[]; shortFormAllowance?: number }): Promise<{ success: boolean }> {
    const plugin = await getNativePlugin()
    if (!plugin) return { success: false }
    try {
      const res = await plugin.setContentFilters({
        blockShorts: !!filters.blockShorts,
        blockReels: !!filters.blockReels,
        blockTikTok: !!filters.blockTikTok,
        blockSnapchat: !!filters.blockSnapchat,
        youtubeStudyMode: !!filters.youtubeStudyMode,
        blockAdultUrls: !!filters.blockAdultUrls,
        blockedWebsites: Array.isArray(filters.blockedWebsites) ? filters.blockedWebsites : [],
        shortFormAllowance: typeof filters.shortFormAllowance === 'number' ? filters.shortFormAllowance : 1,
      })
      return { success: res?.success ?? true }
    } catch {
      return { success: false }
    }
  },

  async getContentFilters(): Promise<{ success: boolean; blockShorts: boolean; blockReels: boolean; blockTikTok: boolean; blockSnapchat: boolean; youtubeStudyMode: boolean; blockAdultUrls: boolean; blockedWebsites: string[]; shortFormAllowance: number; checkInEnabled: boolean; serviceRunning: boolean }> {
    const plugin = await getNativePlugin()
    const fallback = {
      success: false, blockShorts: false, blockReels: false, blockTikTok: false,
      blockSnapchat: false, youtubeStudyMode: false, blockAdultUrls: false,
      blockedWebsites: [] as string[], shortFormAllowance: 1, checkInEnabled: false, serviceRunning: false,
    }
    if (!plugin) return fallback
    try {
      const res = await plugin.getContentFilters()
      return {
        success: !!res?.success,
        blockShorts: !!res?.blockShorts,
        blockReels: !!res?.blockReels,
        blockTikTok: !!res?.blockTikTok,
        blockSnapchat: !!res?.blockSnapchat,
        youtubeStudyMode: !!res?.youtubeStudyMode,
        blockAdultUrls: !!res?.blockAdultUrls,
        blockedWebsites: Array.isArray(res?.blockedWebsites) ? res.blockedWebsites : [],
        shortFormAllowance: typeof res?.shortFormAllowance === 'number' ? res.shortFormAllowance : 1,
        checkInEnabled: !!res?.checkInEnabled,
        serviceRunning: !!res?.serviceRunning,
      }
    } catch {
      return fallback
    }
  },

  async setCheckInEnabled(enabled: boolean): Promise<{ success: boolean }> {
    const plugin = await getNativePlugin()
    if (!plugin) return { success: false }
    try {
      const res = await plugin.setCheckInEnabled({ enabled: !!enabled })
      return { success: res?.success ?? true }
    } catch {
      return { success: false }
    }
  },

  async setYoutubeStudyMode(enabled: boolean): Promise<{ success: boolean }> {
    const plugin = await getNativePlugin()
    if (!plugin) return { success: false }
    try {
      const res = await plugin.setYoutubeStudyMode({ enabled: !!enabled })
      return { success: res?.success ?? true }
    } catch {
      return { success: false }
    }
  },

  /** Open the in-app distraction-free Study YouTube player (native WebView). */
  async openStudyYouTube(): Promise<{ success: boolean; error?: string }> {
    const plugin = await getNativePlugin()
    if (!plugin) return { success: false, error: 'Not available on web' }
    try {
      const res = await plugin.openStudyYouTube()
      return { success: res?.success ?? true, error: res?.error }
    } catch (e: any) {
      return { success: false, error: e?.message }
    }
  },

  async setBreakBlockingEnabled(enabled: boolean): Promise<{ success: boolean }> {
    const plugin = await getNativePlugin()
    if (!plugin) return { success: false }
    try {
      const res = await plugin.setBreakBlockingEnabled({ enabled })
      return { success: res?.success ?? true }
    } catch {
      return { success: false }
    }
  },

  async getAlwaysBlockedList(): Promise<{ packages: string[] }> {
    const plugin = await getNativePlugin()
    if (!plugin) return { packages: [] }
    try {
      const res = await plugin.getAlwaysBlockedList()
      return { packages: Array.isArray(res?.packages) ? res.packages : [] }
    } catch {
      return { packages: [] }
    }
  },

  async getBreakBlockedList(): Promise<{ packages: string[] }> {
    const plugin = await getNativePlugin()
    if (!plugin) return { packages: [] }
    try {
      const res = await plugin.getBreakBlockedList()
      return { packages: Array.isArray(res?.packages) ? res.packages : [] }
    } catch {
      return { packages: [] }
    }
  },

  async getSessionBlockedList(): Promise<{ packages: string[]; success: boolean }> {
    const plugin = await getNativePlugin()
    if (!plugin) return { packages: [], success: false }
    try {
      const res = await plugin.getSessionBlockedList()
      return {
        packages: Array.isArray(res?.packages) ? res.packages : [],
        success: res?.success === true,
      }
    } catch {
      return { packages: [], success: false }
    }
  },

  addListener(event: string, handler: EventHandler): { remove: () => void } {
    if (!eventListeners.has(event)) {
      eventListeners.set(event, new Set())
      getNativePlugin().then((plugin) => {
        if (plugin) {
          plugin.addListener(event, (data: any) => {
            const handlers = eventListeners.get(event)
            if (handlers) handlers.forEach((h) => h(data))
          }).then((handle: { remove: () => void }) => {
            nativeListeners.set(event, handle)
          }).catch((err: any) => {
            console.error(`[DeepLockPlugin] Failed to register native listener for '${event}':`, err)
          })
        }
      }).catch(() => {})
    }
    eventListeners.get(event)!.add(handler)
    return {
      remove: () => {
        const handlers = eventListeners.get(event)
        if (handlers) {
          handlers.delete(handler)
          if (handlers.size === 0) {
            eventListeners.delete(event)
            const native = nativeListeners.get(event)
            if (native) {
              native.remove()
              nativeListeners.delete(event)
            }
          }
        }
      },
    }
  },
}

export function getDistractionLabel(count: number): string {
  if (count === 0) return 'No distractions'
  if (count === 1) return '1 distraction'
  return `${count} distractions`
}

export function formatTimeOutside(ms: number): string {
  const seconds = Math.floor(ms / 1000)
  if (seconds < 60) return `${seconds}s`
  const minutes = Math.floor(seconds / 60)
  const secs = seconds % 60
  return secs > 0 ? `${minutes}m ${secs}s` : `${minutes}m`
}
