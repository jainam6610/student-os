/**
 * The distraction ledger: types and normalization shared by the native bridge,
 * the store and the UI.
 *
 * This module deliberately has no runtime dependency on the store. The bridge
 * (`lib/deep-lock/plugin.ts`) imports the store, so anything the store needs
 * from the ledger lives here to keep the import graph acyclic.
 */

/** One blocked-app attempt, as recorded in the native database. */
export interface DistractionLedgerEntry {
  id: number
  packageName: string
  appName: string
  timestamp: number
  /** The focus session the attempt belongs to; null when there was none. */
  sessionId: string | null
  attempts: number
  /** True when the user chose to continue anyway and left the block. */
  continueAnywayUsed: boolean
  blockingMode: string
  timeRemainingSeconds: number
}

/** How often one app pulled the user away. */
export interface DistractionAppStat {
  packageName: string
  appName: string
  count: number
  continueCount: number
}

/** Attempts grouped by the local hour of the day (0-23). */
export interface DistractionHourStat {
  hour: number
  count: number
}

/**
 * The distraction ledger, read from the native database.
 *
 * The database is the single source of truth. `available: false` means the
 * ledger could not be read — it never means "there were no distractions".
 */
export interface DistractionLedger {
  available: boolean
  entries: DistractionLedgerEntry[]
  total: number
  today: number
  week: number
  bypasses: number
  sessionsAffected: number
  uniqueApps: number
  topApps: DistractionAppStat[]
  byHour: DistractionHourStat[]
}

type RawLedgerEntry = Partial<DistractionLedgerEntry> | null | undefined

/** Normalizes a raw bridge entry; a missing session is null, never ''. */
export function normalizeLedgerEntry(raw: RawLedgerEntry): DistractionLedgerEntry | null {
  if (!raw || typeof raw !== 'object') return null
  const packageName = typeof raw.packageName === 'string' ? raw.packageName : ''
  const appName = typeof raw.appName === 'string' && raw.appName.length > 0
    ? raw.appName
    : packageName
  if (!packageName) return null
  const sessionId = typeof raw.sessionId === 'string' && raw.sessionId.length > 0
    ? raw.sessionId
    : null
  return {
    id: typeof raw.id === 'number' ? raw.id : 0,
    packageName,
    appName,
    timestamp: typeof raw.timestamp === 'number' ? raw.timestamp : 0,
    sessionId,
    attempts: typeof raw.attempts === 'number' ? raw.attempts : 0,
    continueAnywayUsed: raw.continueAnywayUsed === true,
    blockingMode: typeof raw.blockingMode === 'string' ? raw.blockingMode : 'STANDARD',
    timeRemainingSeconds: typeof raw.timeRemainingSeconds === 'number' ? raw.timeRemainingSeconds : 0,
  }
}

/** Normalizes the native ledger response, dropping malformed rows. */
export function normalizeDistractionLedger(result: unknown): DistractionLedger {
  const raw = (result ?? {}) as Partial<DistractionLedger>
  const entries = Array.isArray(raw.entries)
    ? raw.entries.map(normalizeLedgerEntry).filter((e): e is DistractionLedgerEntry => e !== null)
    : []
  const rawTopApps: unknown[] = Array.isArray(raw.topApps) ? (raw.topApps as unknown[]) : []
  const rawByHour: unknown[] = Array.isArray(raw.byHour) ? (raw.byHour as unknown[]) : []
  const topApps = rawTopApps
    .filter((s): s is Record<string, unknown> => !!s && typeof s === 'object')
    .map((s) => ({
      packageName: typeof s.packageName === 'string' ? s.packageName : '',
      appName: typeof s.appName === 'string' && s.appName.length > 0
        ? s.appName
        : (typeof s.packageName === 'string' ? s.packageName : ''),
      count: typeof s.count === 'number' ? s.count : 0,
      continueCount: typeof s.continueCount === 'number' ? s.continueCount : 0,
    }))
    .filter((s) => s.packageName.length > 0)
  const byHour = rawByHour
    .filter((s): s is Record<string, unknown> => !!s && typeof s === 'object')
    .map((s) => ({
      hour: typeof s.hour === 'number' ? s.hour : 0,
      count: typeof s.count === 'number' ? s.count : 0,
    }))
    .filter((s) => s.hour >= 0 && s.hour <= 23)
  return {
    available: raw.available === true,
    entries,
    total: typeof raw.total === 'number' ? raw.total : 0,
    today: typeof raw.today === 'number' ? raw.today : 0,
    week: typeof raw.week === 'number' ? raw.week : 0,
    bypasses: typeof raw.bypasses === 'number' ? raw.bypasses : 0,
    sessionsAffected: typeof raw.sessionsAffected === 'number' ? raw.sessionsAffected : 0,
    uniqueApps: typeof raw.uniqueApps === 'number' ? raw.uniqueApps : 0,
    topApps,
    byHour,
  }
}

/** The ledger state used when the native side cannot be reached at all. */
export function emptyDistractionLedger(): DistractionLedger {
  return {
    available: false,
    entries: [],
    total: 0,
    today: 0,
    week: 0,
    bypasses: 0,
    sessionsAffected: 0,
    uniqueApps: 0,
    topApps: [],
    byHour: [],
  }
}
