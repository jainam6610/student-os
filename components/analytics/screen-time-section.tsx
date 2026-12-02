'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { Capacitor } from '@capacitor/core'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Activity, ArrowDownRight, ArrowUpRight, Clock3, LockKeyhole, RefreshCw, Smartphone } from 'lucide-react'
import { deepLockPlugin, type ScreenTimeUsage } from '@/lib/deep-lock/plugin'
import { Card } from '@/components/ui/glass-card'
import { cn } from '@/lib/utils'

type UsageRange = 'today' | 'week'
type LoadState = 'checking' | 'ready' | 'denied' | 'unsupported' | 'error'

const DAY_MS = 24 * 60 * 60 * 1000

function localDateKey(date: Date): string {
  const year = date.getFullYear()
  const month = `${date.getMonth() + 1}`.padStart(2, '0')
  const day = `${date.getDate()}`.padStart(2, '0')
  return `${year}-${month}-${day}`
}

function formatDuration(ms: number): string {
  const minutes = Math.floor(Math.max(0, ms) / 60_000)
  const hours = Math.floor(minutes / 60)
  const remainder = minutes % 60
  return hours ? `${hours}h ${remainder}m` : `${remainder}m`
}

function formatChange(current: number, previous: number): { value: string; direction: 'up' | 'down' | 'same' } {
  if (previous <= 0) return { value: previous === current ? 'No change' : 'No earlier data', direction: 'same' }
  const percent = Math.round(((current - previous) / previous) * 100)
  return { value: `${Math.abs(percent)}% ${percent > 0 ? 'more' : percent < 0 ? 'less' : 'same'}`, direction: percent > 0 ? 'up' : percent < 0 ? 'down' : 'same' }
}

export function ScreenTimeSection() {
  const [range, setRange] = useState<UsageRange>('today')
  const [loadState, setLoadState] = useState<LoadState>('checking')
  const [usage, setUsage] = useState<ScreenTimeUsage | null>(null)
  const [refreshing, setRefreshing] = useState(false)

  const load = useCallback(async (showSpinner = false) => {
    if (Capacitor.getPlatform() !== 'android') {
      setLoadState('unsupported')
      return
    }
    if (showSpinner) setRefreshing(true)
    try {
      const permission = await deepLockPlugin.isUsageAccessGranted()
      if (!permission.granted) {
        setLoadState('denied')
        setUsage(null)
        return
      }
      const result = await deepLockPlugin.getScreenTimeUsage()
      if (!result.granted) {
        setLoadState('denied')
        setUsage(null)
        return
      }
      setUsage(result)
      setLoadState('ready')
    } catch {
      setLoadState('error')
    } finally {
      setRefreshing(false)
    }
  }, [])

  useEffect(() => { void load() }, [load])
  useEffect(() => {
    const refreshWhenVisible = () => { if (document.visibilityState === 'visible') void load() }
    document.addEventListener('visibilitychange', refreshWhenVisible)
    return () => document.removeEventListener('visibilitychange', refreshWhenVisible)
  }, [load])

  const model = useMemo(() => {
    if (!usage) return null
    const today = new Date()
    today.setHours(0, 0, 0, 0)
    const days = Array.from({ length: range === 'today' ? 1 : 7 }, (_, index) => {
      const date = new Date(today.getTime() - (range === 'today' ? 0 : 6 - index) * DAY_MS)
      const dateKey = localDateKey(date)
      const entry = usage.days.find((item) => item.date === dateKey)
      return {
        date: dateKey,
        label: range === 'today' ? 'Today' : date.toLocaleDateString(undefined, { weekday: 'short' }),
        value: entry?.screenTimeMs ?? 0,
      }
    })
    const total = days.reduce((sum, day) => sum + day.value, 0)
    const previous = range === 'today'
      ? usage.days.find((item) => item.date === localDateKey(new Date(today.getTime() - DAY_MS)))?.screenTimeMs ?? 0
      : usage.days.filter((item) => item.date < localDateKey(new Date(today.getTime() - 6 * DAY_MS))).reduce((sum, day) => sum + day.screenTimeMs, 0)
    const apps = usage.apps
      .map((app) => ({ name: app.appName, packageName: app.packageName, time: range === 'today' ? app.todayMs : app.weekMs }))
      .filter((app) => app.time > 0)
      .sort((a, b) => b.time - a.time)
      .slice(0, 6)
    return { days, total, previous, apps, change: formatChange(total, previous) }
  }, [usage, range])

  const openSettings = async () => {
    setRefreshing(true)
    await deepLockPlugin.openUsageAccessSettings()
    setRefreshing(false)
  }

  return (
    <section aria-labelledby="screen-time-title" className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-primary/80">Digital wellbeing</p>
          <h2 id="screen-time-title" className="mt-1 text-base font-semibold tracking-tight text-foreground">Screen time</h2>
        </div>
        {loadState === 'ready' && (
          <div className="flex items-center gap-2">
            <div className="flex rounded-lg border border-border bg-muted/40 p-0.5" role="group" aria-label="Screen time period">
              {(['today', 'week'] as UsageRange[]).map((period) => (
                <button key={period} type="button" onClick={() => setRange(period)} aria-pressed={range === period}
                  className={cn('rounded-md px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring', range === period ? 'bg-background text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground')}>
                  {period === 'today' ? 'Today' : '7 days'}
                </button>
              ))}
            </div>
            <button type="button" onClick={() => void load(true)} disabled={refreshing} aria-label="Refresh screen time"
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-border text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50">
              <RefreshCw className={cn('h-3.5 w-3.5', refreshing && 'animate-spin')} />
            </button>
          </div>
        )}
      </div>

      {loadState === 'checking' && (
        <Card className="flex min-h-36 items-center justify-center gap-2 p-5 text-sm text-muted-foreground" aria-live="polite">
          <Activity className="h-4 w-4 animate-pulse text-primary" /> Checking on-device usage access…
        </Card>
      )}

      {loadState === 'unsupported' && (
        <Card className="flex items-start gap-3 p-4 sm:p-5">
          <Smartphone className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
          <div><p className="text-sm font-medium text-foreground">Phone usage stats are available in the Android app</p>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">This view needs Android Usage Access. Your study focus time remains available in the Trends charts above.</p></div>
        </Card>
      )}

      {loadState === 'denied' && (
        <Card className="relative overflow-hidden p-4 sm:p-5">
          <div className="absolute -right-8 -top-10 h-32 w-32 rounded-full bg-primary/10 blur-3xl" />
          <div className="relative flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-primary/15 bg-primary/10 text-primary"><LockKeyhole className="h-4 w-4" /></span>
              <div><p className="text-sm font-semibold text-foreground">See how your phone time adds up</p>
                <p className="mt-1 max-w-xl text-xs leading-relaxed text-muted-foreground">Allow Usage Access to view daily totals and your most-used apps. This data stays on your device and is read only when you open Trends.</p></div>
            </div>
            <button type="button" onClick={() => void openSettings()} disabled={refreshing}
              className="min-h-10 shrink-0 rounded-lg bg-primary px-4 text-xs font-semibold text-primary-foreground transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50">
              Open Usage Access settings
            </button>
          </div>
        </Card>
      )}

      {loadState === 'error' && (
        <Card className="flex flex-col items-start gap-3 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
          <div><p className="text-sm font-medium text-foreground">Screen time could not be loaded</p><p className="mt-1 text-xs text-muted-foreground">Try refreshing after checking Android Usage Access.</p></div>
          <button type="button" onClick={() => void load(true)} className="min-h-9 rounded-lg border border-border px-3 text-xs font-medium text-foreground hover:bg-muted">Try again</button>
        </Card>
      )}

      {loadState === 'ready' && model && (
        <div className="grid gap-3 lg:grid-cols-[1.25fr_0.75fr]">
          <Card className="overflow-hidden p-4 sm:p-5">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="text-xs text-muted-foreground">{range === 'today' ? 'Used today' : 'Used in the last 7 days'}</p>
                <p className="mt-1 text-3xl font-semibold tracking-tight text-foreground tabular-nums">{formatDuration(model.total)}</p>
              </div>
              <div className={cn('mb-1 inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium', model.change.direction === 'up' ? 'bg-warning/10 text-warning' : model.change.direction === 'down' ? 'bg-success/10 text-success' : 'bg-muted text-muted-foreground')}>
                {model.change.direction === 'up' ? <ArrowUpRight className="h-3 w-3" /> : model.change.direction === 'down' ? <ArrowDownRight className="h-3 w-3" /> : <Clock3 className="h-3 w-3" />}
                {model.change.value} vs {range === 'today' ? 'yesterday' : 'prior 7 days'}
              </div>
            </div>
            <div className="mt-5 h-40 w-full" aria-label="Screen time by day">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={model.days} margin={{ top: 4, right: 0, left: -20, bottom: 0 }}>
                  <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 3" />
                  <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fill: 'var(--muted-foreground)', fontSize: 10 }} />
                  <YAxis axisLine={false} tickLine={false} tick={{ fill: 'var(--muted-foreground)', fontSize: 10 }} tickFormatter={(value: number) => `${Math.round(value / 3_600_000)}h`} width={32} />
                  <Tooltip cursor={{ fill: 'var(--muted)', opacity: 0.35 }} contentStyle={{ background: 'var(--popover)', border: '1px solid var(--border)', borderRadius: 10, fontSize: 12 }} formatter={(value: number) => [formatDuration(value), 'Screen time']} />
                  <Bar dataKey="value" fill="var(--primary)" radius={[5, 5, 1, 1]} maxBarSize={36} />
                </BarChart>
              </ResponsiveContainer>
            </div>
            <p className="mt-1 text-[10px] text-muted-foreground">On-device app usage · {range === 'today' ? 'local day' : 'today and the previous 6 days'}</p>
          </Card>

          <Card className="p-4 sm:p-5">
            <div className="flex items-center justify-between gap-2">
              <div><h3 className="text-sm font-semibold text-foreground">Most-used apps</h3><p className="mt-0.5 text-[10px] text-muted-foreground">{range === 'today' ? 'Today' : 'Last 7 days'}</p></div>
              <Smartphone className="h-4 w-4 text-muted-foreground" />
            </div>
            {model.apps.length ? (
              <ol className="mt-4 space-y-3">
                {model.apps.map((app, index) => {
                  const share = model.total > 0 ? Math.min(100, (app.time / model.total) * 100) : 0
                  return <li key={app.packageName} className="flex items-center gap-3">
                    <span className="w-4 text-[10px] font-medium tabular-nums text-muted-foreground">{index + 1}</span>
                    <div className="min-w-0 flex-1">
                      <div className="mb-1 flex items-center justify-between gap-2"><span className="truncate text-xs font-medium text-foreground">{app.name}</span><span className="shrink-0 text-[11px] tabular-nums text-muted-foreground">{formatDuration(app.time)}</span></div>
                      <div className="h-1 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-primary/75" style={{ width: `${share}%` }} /></div>
                    </div>
                  </li>
                })}
              </ol>
            ) : (
              <div className="mt-5 rounded-xl border border-dashed border-border px-3 py-6 text-center"><p className="text-xs font-medium text-foreground">No app usage recorded yet</p><p className="mt-1 text-[10px] text-muted-foreground">Usage details appear as Android records activity.</p></div>
            )}
            <p className="mt-4 border-t border-border pt-3 text-[10px] leading-relaxed text-muted-foreground">App names and durations are read from Android and are not uploaded or stored by Student OS.</p>
          </Card>
        </div>
      )}
    </section>
  )
}
