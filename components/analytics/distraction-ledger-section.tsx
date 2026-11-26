'use client'

import { useMemo } from 'react'
import { motion } from 'framer-motion'
import { format } from 'date-fns'
import { ShieldAlert, ShieldCheck, TriangleAlert, History } from 'lucide-react'
import { Card } from '@/components/ui/glass-card'
import { staggerItem } from '@/components/motion'
import { useStore } from '@/lib/store'
import type { DistractionLedger, DistractionLedgerEntry } from '@/lib/deep-lock/ledger'
import { cn } from '@/lib/utils'

/** How many recent attempts the list shows. */
const MAX_VISIBLE_ENTRIES = 25

function formatAttemptTime(timestamp: number): string {
  if (!timestamp) return 'Unknown time'
  try {
    return format(new Date(timestamp), 'MMM d, HH:mm')
  } catch {
    return 'Unknown time'
  }
}

/** How the attempt was blocked. */
function formatMode(mode: string): string {
  switch (mode.toUpperCase()) {
    case 'STRICT':
    case 'HARDCORE':
      return 'Hardcore'
    case 'BREAK':
      return 'Break'
    default:
      return 'Standard'
  }
}

function StatTile({
  value,
  label,
  tone = 'default',
}: {
  value: number | string
  label: string
  tone?: 'default' | 'destructive' | 'success'
}) {
  return (
    <div
      className={cn(
        'p-3 rounded-xl border',
        tone === 'destructive'
          ? 'bg-destructive/5 border-destructive/10'
          : tone === 'success'
            ? 'bg-success/5 border-success/10'
            : 'bg-muted/30 border-border',
      )}
    >
      <p className="text-lg sm:text-xl font-bold text-foreground">{value}</p>
      <p className="text-[10px] text-muted-foreground">{label}</p>
    </div>
  )
}

function AttemptRow({ entry }: { entry: DistractionLedgerEntry }) {
  return (
    <li className="flex items-start justify-between gap-3 py-2.5">
      <div className="min-w-0">
        <p className="text-xs sm:text-sm font-medium text-foreground truncate">
          {entry.appName}
        </p>
        <p className="text-[10px] text-muted-foreground truncate">{entry.packageName}</p>
      </div>
      <div className="text-right shrink-0">
        <p className="text-[10px] text-muted-foreground">{formatAttemptTime(entry.timestamp)}</p>
        <div className="mt-0.5 flex items-center justify-end gap-1">
          <span className="px-1.5 py-0.5 rounded-md bg-muted text-[9px] font-medium text-muted-foreground">
            {formatMode(entry.blockingMode)}
          </span>
          {entry.continueAnywayUsed && (
            <span className="px-1.5 py-0.5 rounded-md bg-destructive/10 text-destructive text-[9px] font-medium">
              Bypassed
            </span>
          )}
        </div>
      </div>
    </li>
  )
}

/**
 * The blocked-app ledger.
 *
 * <p>Every number here comes from the native database that actually records
 * the attempts. The UI keeps no copy of its own, so what is shown here is
 * always what was recorded.</p>
 *
 * <p>An unavailable ledger is shown as such. It is never rendered as "zero
 * distractions", which would be a lie: a failed read is not an empty
 * history.</p>
 */
export function DistractionLedgerSection({ ledger }: { ledger: DistractionLedger }) {
  const entries = useMemo(
    () => ledger.entries.slice(0, MAX_VISIBLE_ENTRIES),
    [ledger.entries],
  )

  if (!ledger.available) {
    return (
      <motion.div variants={staggerItem}>
        <Card className="p-4 sm:p-5">
          <h3 className="text-xs sm:text-sm font-medium text-foreground mb-3 flex items-center gap-2">
            <TriangleAlert className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-muted-foreground" />
            Distraction ledger
          </h3>
          <p className="text-xs text-muted-foreground">
            The ledger could not be read on this device. Deep Lock records blocked
            apps in a local database — the count is unknown, not zero.
          </p>
        </Card>
      </motion.div>
    )
  }

  if (ledger.total === 0) {
    return (
      <motion.div variants={staggerItem}>
        <Card className="p-4 sm:p-5">
          <h3 className="text-xs sm:text-sm font-medium text-foreground mb-3 flex items-center gap-2">
            <ShieldCheck className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-success" />
            Distraction ledger
          </h3>
          <p className="text-xs text-muted-foreground">
            No blocked apps recorded yet. Attempts appear here the moment Deep
            Lock blocks one during a focus session.
          </p>
        </Card>
      </motion.div>
    )
  }

  const maxAppCount = ledger.topApps[0]?.count ?? 1

  return (
    <motion.div variants={staggerItem}>
      <Card className="p-4 sm:p-5">
        <h3 className="text-xs sm:text-sm font-medium text-foreground mb-3 sm:mb-4 flex items-center gap-2">
          <ShieldAlert className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-destructive" />
          Distraction ledger
        </h3>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-3">
          <StatTile value={ledger.total} label="Total attempts" tone="destructive" />
          <StatTile value={ledger.today} label="Today" />
          <StatTile value={ledger.week} label="This week" />
          <StatTile value={ledger.bypasses} label="Continued anyway" />
        </div>

        <div className="mt-3 pt-3 border-t border-border flex flex-wrap gap-x-4 gap-y-1">
          <p className="text-[10px] text-muted-foreground">
            <span className="font-semibold text-foreground">{ledger.sessionsAffected}</span>{' '}
            session{ledger.sessionsAffected === 1 ? '' : 's'} affected
          </p>
          <p className="text-[10px] text-muted-foreground">
            <span className="font-semibold text-foreground">{ledger.uniqueApps}</span>{' '}
            app{ledger.uniqueApps === 1 ? '' : 's'} pulled you away
          </p>
        </div>

        {ledger.topApps.length > 0 && (
          <div className="mt-4">
            <p className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground mb-2">
              Most distracting apps
            </p>
            <ul className="space-y-2">
              {ledger.topApps.map((app) => (
                <li key={app.packageName}>
                  <div className="flex items-center justify-between gap-3 mb-1">
                    <span className="text-xs text-foreground truncate">{app.appName}</span>
                    <span className="text-[10px] text-muted-foreground shrink-0">
                      {app.count} attempt{app.count === 1 ? '' : 's'}
                      {app.continueCount > 0 ? ` · ${app.continueCount} bypassed` : ''}
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-muted overflow-hidden">
                    <div
                      className="h-full rounded-full bg-destructive/70"
                      style={{ width: `${Math.max(6, (app.count / maxAppCount) * 100)}%` }}
                    />
                  </div>
                </li>
              ))}
            </ul>
          </div>
        )}

        {ledger.byHour.length > 0 && (
          <div className="mt-4">
            <p className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground mb-2">
              When distractions happen
            </p>
            <div className="flex flex-wrap gap-1.5">
              {ledger.byHour
                .slice()
                .sort((a, b) => a.hour - b.hour)
                .map((slot) => (
                  <span
                    key={slot.hour}
                    className="px-2 py-0.5 rounded-md bg-destructive/10 text-destructive text-[10px] font-medium"
                  >
                    {String(slot.hour).padStart(2, '0')}:00 · {slot.count}
                  </span>
                ))}
            </div>
          </div>
        )}

        {entries.length > 0 && (
          <div className="mt-4 pt-3 border-t border-border">
            <p className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground mb-1 flex items-center gap-1.5">
              <History className="w-3 h-3" />
              Recent attempts
            </p>
            <ul className="divide-y divide-border">
              {entries.map((entry) => (
                <AttemptRow key={`${entry.id}-${entry.timestamp}`} entry={entry} />
              ))}
            </ul>
          </div>
        )}
      </Card>
    </motion.div>
  )
}

/** The ledger section wired to the store. */
export function ConnectedDistractionLedgerSection() {
  const ledger = useStore((s) => s.distractionLedger)
  return <DistractionLedgerSection ledger={ledger} />
}
