'use client'

import { useCallback, useEffect, useState } from 'react'
import {
  ArrowLeft, ArrowRight, BookOpen, GraduationCap, Monitor, Moon, Sun, Sunrise, Target, UserRound,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { OnboardingLayout } from './onboarding-layout'
import {
  ACCENT_SWATCHES,
  DEFAULT_SETUP_DRAFT,
  SETUP_ACCENT_COLORS,
  SETUP_FOCUS_DURATIONS,
  type SetupDraft,
} from '@/hooks/use-onboarding'
import { completeWorkspaceSetup } from '@/lib/onboarding-setup'

const DRAFT_KEY = 'student-os-setup-draft-v1'
const TOTAL_PAGES = 2

const EXAMS = [
  { value: 'jee', label: 'JEE' },
  { value: 'neet', label: 'NEET' },
  { value: 'class-10', label: 'Class 10' },
  { value: 'class-12', label: 'Class 12' },
  { value: 'upsc', label: 'UPSC' },
  { value: 'other', label: 'Other' },
] as const

const THEMES = [
  { value: 'light', label: 'Light', icon: Sun },
  { value: 'dark', label: 'Dark', icon: Moon },
  { value: 'amoled', label: 'AMOLED', icon: Monitor },
] as const

const FONT_SIZES = [
  { value: 'small', label: 'Small' },
  { value: 'medium', label: 'Medium' },
  { value: 'large', label: 'Large' },
] as const

const STUDY_STYLES = [
  { value: 'deep-work', label: 'Deep work — long uninterrupted blocks' },
  { value: 'consistent', label: 'Consistent — same time every day' },
  { value: 'sprint', label: 'Sprint — short intense bursts' },
  { value: 'night-owl', label: 'Night owl — late study sessions' },
] as const

const card = 'rounded-2xl border border-border/60 bg-surface-container-low p-4'
const label = 'flex items-center gap-2 text-sm font-semibold text-foreground'
const optional = 'text-xs font-normal text-muted-foreground'
const field = 'h-11 w-full rounded-xl border border-border/60 bg-background px-3 text-sm text-foreground outline-none focus:border-primary'

function choice(active: boolean) {
  return cn(
    'min-h-11 rounded-xl border px-3 py-2.5 text-sm font-medium transition-colors',
    active
      ? 'border-primary bg-primary/10 text-primary'
      : 'border-border/50 bg-surface-container-high text-muted-foreground hover:text-foreground'
  )
}

function Switch({ on }: { on: boolean }) {
  return (
    <span
      className={cn(
        'flex h-6 w-10 shrink-0 items-center rounded-full p-0.5 transition-colors',
        on ? 'bg-primary' : 'bg-surface-container-highest'
      )}
      aria-hidden="true"
    >
      <span className={cn('h-5 w-5 rounded-full bg-background transition-transform', on && 'translate-x-4')} />
    </span>
  )
}

export function WelcomeScreen() {
  const [draft, setDraft] = useState<SetupDraft>(DEFAULT_SETUP_DRAFT)
  const [page, setPage] = useState(0)
  const [ready, setReady] = useState(false)
  const [restored, setRestored] = useState(false)

  useEffect(() => {
    try {
      const saved = localStorage.getItem(DRAFT_KEY)
      if (saved) {
        setDraft(() => ({ ...DEFAULT_SETUP_DRAFT, ...(JSON.parse(saved) as Partial<SetupDraft>) }))
        setRestored(true)
      }
    } catch {
      /* storage can be unavailable */
    }
    setReady(true)
  }, [])

  useEffect(() => {
    if (!ready) return
    try {
      localStorage.setItem(DRAFT_KEY, JSON.stringify(draft))
    } catch {
      /* storage can be unavailable */
    }
  }, [draft, ready])

  const update = useCallback((values: Partial<SetupDraft>) => {
    setDraft((current) => ({ ...current, ...values }))
  }, [])

  const complete = useCallback((values: SetupDraft) => {
    completeWorkspaceSetup(values)
    try {
      localStorage.removeItem(DRAFT_KEY)
    } catch {
      /* storage can be unavailable */
    }
  }, [])

  const goToPage = useCallback((next: number) => {
    setPage(next)
    requestAnimationFrame(() => {
      document.querySelector('[data-onboarding-scroll]')?.scrollTo({ top: 0 })
    })
  }, [])

  return (
    <OnboardingLayout fullScreen>
      <div className="mx-auto w-full max-w-lg space-y-4 pb-2">
        {/* ── Header ───────────────────────────────────── */}
        <header className="pb-1 text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
            <GraduationCap aria-hidden="true" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            {page === 0 ? 'Set up your study space' : 'Fine-tune your workspace'}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {page === 0
              ? 'Everything is optional. Change any of it later in Settings.'
              : 'All optional. Skip anything you are not sure about.'}
          </p>
          {restored && page === 0 && (
            <p className="mt-2 text-xs text-muted-foreground">We restored your last setup draft.</p>
          )}
          <div className="mt-3 flex items-center justify-center gap-1.5" aria-label={`Step ${page + 1} of ${TOTAL_PAGES}`}>
            {Array.from({ length: TOTAL_PAGES }).map((_, index) => (
              <span
                key={index}
                className={cn(
                  'h-1.5 rounded-full transition-all',
                  index === page ? 'w-5 bg-primary' : 'w-1.5 bg-muted-foreground/25'
                )}
              />
            ))}
          </div>
        </header>

        {page === 0 ? (
          <>
            {/* ── Name ─────────────────────────────────── */}
            <section className={card}>
              <label className={label} htmlFor="setup-name">
                <UserRound className="h-4 w-4 text-primary" aria-hidden="true" /> Name <span className={optional}>(optional)</span>
              </label>
              <input
                id="setup-name"
                value={draft.name}
                maxLength={50}
                autoComplete="name"
                onChange={(event) => update({ name: event.target.value })}
                placeholder="Student"
                className={cn(field, 'mt-2')}
              />
            </section>

            {/* ── Exam ─────────────────────────────────── */}
            <section className={card}>
              <h2 className={label}>
                <BookOpen className="h-4 w-4 text-primary" aria-hidden="true" /> Preparing for{' '}
                <span className={optional}>(optional)</span>
              </h2>
              <div role="radiogroup" aria-label="Preparing for" className="mt-2 grid grid-cols-3 gap-2">
                {EXAMS.map((item) => (
                  <button
                    type="button"
                    key={item.value}
                    role="radio"
                    aria-checked={draft.exam === item.value}
                    onClick={() => update({ exam: item.value })}
                    className={choice(draft.exam === item.value)}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              <label className={cn(label, 'mt-4')} htmlFor="setup-exam-date">
                Exam date <span className={optional}>(optional)</span>
              </label>
              <input
                id="setup-exam-date"
                type="date"
                autoComplete="off"
                value={draft.examDate}
                onChange={(event) => update({ examDate: event.target.value })}
                className={cn(field, 'mt-2')}
              />

              {draft.exam !== 'other' && (
                <button
                  type="button"
                  role="switch"
                  aria-checked={draft.loadSyllabus}
                  onClick={() => update({ loadSyllabus: !draft.loadSyllabus })}
                  className="mt-3 flex min-h-11 w-full items-center justify-between gap-3 rounded-xl border border-border/50 px-3 text-left text-sm"
                >
                  <span>
                    Load the {EXAMS.find((item) => item.value === draft.exam)?.label} syllabus
                    <span className={cn(optional, 'ml-1')}>(optional)</span>
                  </span>
                  <Switch on={draft.loadSyllabus} />
                </button>
              )}
            </section>

            {/* ── Daily goal ───────────────────────────── */}
            <section className={card}>
              <h2 className={label}>
                <Target className="h-4 w-4 text-primary" aria-hidden="true" /> Daily focus goal{' '}
                <span className={optional}>(optional)</span>
              </h2>
              <div className="mt-2 flex items-center gap-2">
                {[60, 120, 180, 240].map((value) => (
                  <button
                    type="button"
                    key={value}
                    aria-pressed={draft.dailyGoal === value}
                    onClick={() => update({ dailyGoal: value })}
                    className={cn(choice(draft.dailyGoal === value), 'flex-1 px-2')}
                  >
                    {value / 60}h
                  </button>
                ))}
              </div>
              <div className="mt-3 flex items-center justify-between gap-3">
                <button
                  type="button"
                  aria-label="Decrease daily focus goal"
                  onClick={() => update({ dailyGoal: Math.max(15, draft.dailyGoal - 15) })}
                  className="min-h-11 min-w-11 rounded-xl border border-border/60 text-lg"
                >
                  −
                </button>
                <span className="text-sm font-semibold text-foreground">
                  {Math.floor(draft.dailyGoal / 60)}h {draft.dailyGoal % 60 ? `${draft.dailyGoal % 60}m` : ''}
                </span>
                <button
                  type="button"
                  aria-label="Increase daily focus goal"
                  onClick={() => update({ dailyGoal: Math.min(600, draft.dailyGoal + 15) })}
                  className="min-h-11 min-w-11 rounded-xl border border-border/60 text-lg"
                >
                  +
                </button>
              </div>
            </section>

            <button
              type="button"
              onClick={() => goToPage(1)}
              className="flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl bg-primary text-base font-semibold text-primary-foreground shadow-lg shadow-primary/20"
            >
              Continue <ArrowRight className="h-5 w-5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => complete(DEFAULT_SETUP_DRAFT)}
              className="block min-h-11 w-full text-center text-sm text-muted-foreground underline underline-offset-4"
            >
              Skip — use defaults
            </button>
          </>
        ) : (
          <>
            {/* ── Appearance ───────────────────────────── */}
            <section className={card}>
              <h2 className={label}>Theme</h2>
              <div className="mt-2 grid grid-cols-3 gap-2">
                {THEMES.map(({ value, label: themeLabel, icon: Icon }) => (
                  <button
                    type="button"
                    key={value}
                    aria-pressed={draft.theme === value}
                    onClick={() => update({ theme: value })}
                    className={cn(choice(draft.theme === value), 'flex flex-col items-center gap-1 py-3 text-xs')}
                  >
                    <Icon className="h-4 w-4" aria-hidden="true" />
                    {themeLabel}
                  </button>
                ))}
              </div>

              <p className={cn(label, 'mt-4')}>Accent colour</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {SETUP_ACCENT_COLORS.map((color) => (
                  <button
                    type="button"
                    key={color}
                    onClick={() => update({ accentColor: color })}
                    aria-label={`${color} accent`}
                    aria-pressed={draft.accentColor === color}
                    className={cn(
                      'min-h-11 min-w-11 rounded-xl border-2 transition-transform',
                      draft.accentColor === color ? 'scale-105 border-foreground' : 'border-transparent'
                    )}
                    style={{ backgroundColor: ACCENT_SWATCHES[color] }}
                  />
                ))}
              </div>

              <p className={cn(label, 'mt-4')}>Text size</p>
              <div className="mt-2 grid grid-cols-3 gap-2">
                {FONT_SIZES.map(({ value, label: sizeLabel }) => (
                  <button
                    type="button"
                    key={value}
                    aria-pressed={draft.fontSize === value}
                    onClick={() => update({ fontSize: value })}
                    className={choice(draft.fontSize === value)}
                  >
                    {sizeLabel}
                  </button>
                ))}
              </div>
            </section>

            {/* ── Focus ────────────────────────────────── */}
            <section className={card}>
              <h2 className={label}>Default session length</h2>
              <div className="mt-2 grid grid-cols-5 gap-2">
                {SETUP_FOCUS_DURATIONS.map((minutes) => (
                  <button
                    type="button"
                    key={minutes}
                    aria-pressed={draft.focusDuration === minutes}
                    onClick={() => update({ focusDuration: minutes })}
                    className={cn(choice(draft.focusDuration === minutes), 'px-1')}
                  >
                    {minutes}
                  </button>
                ))}
              </div>
              <p className="mt-2 text-xs text-muted-foreground">Minutes per focus session.</p>
            </section>

            {/* ── Schedule ─────────────────────────────── */}
            <section className={card}>
              <h2 className={label}>Daily rhythm</h2>
              <div className="mt-2 grid grid-cols-2 gap-3">
                <div>
                  <label className="flex items-center gap-1 text-xs text-muted-foreground" htmlFor="setup-wake">
                    <Sunrise className="h-3.5 w-3.5" aria-hidden="true" /> Wake time
                  </label>
                  <input
                    id="setup-wake"
                    type="time"
                    autoComplete="off"
                    value={draft.wakeTime}
                    onChange={(event) => update({ wakeTime: event.target.value })}
                    className={cn(field, 'mt-1')}
                  />
                </div>
                <div>
                  <label className="flex items-center gap-1 text-xs text-muted-foreground" htmlFor="setup-sleep">
                    <Moon className="h-3.5 w-3.5" aria-hidden="true" /> Sleep time
                  </label>
                  <input
                    id="setup-sleep"
                    type="time"
                    autoComplete="off"
                    value={draft.sleepTime}
                    onChange={(event) => update({ sleepTime: event.target.value })}
                    className={cn(field, 'mt-1')}
                  />
                </div>
              </div>

              <label className="mt-4 block text-xs text-muted-foreground" htmlFor="setup-style">
                Study style
              </label>
              <select
                id="setup-style"
                value={draft.studyStyle}
                onChange={(event) => update({ studyStyle: event.target.value as SetupDraft['studyStyle'] })}
                className={cn(field, 'mt-1')}
              >
                {STUDY_STYLES.map((style) => (
                  <option key={style.value} value={style.value}>
                    {style.label}
                  </option>
                ))}
              </select>
            </section>

            {/* ── Preferences ──────────────────────────── */}
            <section className={card}>
              <h2 className={label}>Preferences</h2>
              <div className="mt-2 space-y-2">
                <button
                  type="button"
                  role="switch"
                  aria-checked={draft.notificationsEnabled}
                  onClick={() => update({ notificationsEnabled: !draft.notificationsEnabled })}
                  className="flex min-h-11 w-full items-center justify-between gap-3 rounded-xl border border-border/50 px-3 text-left text-sm"
                >
                  <span>Alarm sound and vibration</span>
                  <Switch on={draft.notificationsEnabled} />
                </button>
                <button
                  type="button"
                  role="switch"
                  aria-checked={draft.showExamCountdown}
                  onClick={() => update({ showExamCountdown: !draft.showExamCountdown })}
                  className="flex min-h-11 w-full items-center justify-between gap-3 rounded-xl border border-border/50 px-3 text-left text-sm"
                >
                  <span>Show exam countdown on launch</span>
                  <Switch on={draft.showExamCountdown} />
                </button>
              </div>
              <p className="mt-3 text-xs text-muted-foreground">
                Deep Lock permissions can be set up later from the Deep Lock tab.
              </p>
            </section>

            <button
              type="button"
              onClick={() => complete(draft)}
              className="flex min-h-14 w-full items-center justify-center rounded-2xl bg-primary text-base font-semibold text-primary-foreground shadow-lg shadow-primary/20"
            >
              Start
            </button>
            <button
              type="button"
              onClick={() => goToPage(0)}
              className="flex min-h-11 w-full items-center justify-center gap-1 text-sm text-muted-foreground"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back
            </button>
          </>
        )}
      </div>
    </OnboardingLayout>
  )
}
