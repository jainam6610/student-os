import { Capacitor, registerPlugin } from '@capacitor/core'
import { format } from 'date-fns'
import { useStore } from '@/lib/store'
import { getPrimaryExam } from '@/lib/exam-countdown'

type WidgetData = {
  configured: boolean
  examName: string
  examDateMillis: number
  focusMinutesToday: number
  dailyGoalMinutes: number
  streak: number
  tasksDueToday: number
  tasksDoneToday: number
  nextEventTitle: string
  nextEventTime: string
  theme: string
}

type WidgetBridge = {
  updateWidgetData(data: WidgetData): Promise<void>
  clearWidgetData(): Promise<void>
  getPendingNavigation(): Promise<{ target?: string }>
}

const widget = registerPlugin<WidgetBridge>('StudentWidget')
let pendingSync: ReturnType<typeof setTimeout> | null = null

const SYNC_DEBOUNCE_MS = 1500

function buildWidgetData(): WidgetData {
  const state = useStore.getState()
  const exam = getPrimaryExam(state.exams)

  const startOfToday = new Date()
  startOfToday.setHours(0, 0, 0, 0)
  const startOfTomorrow = new Date(startOfToday)
  startOfTomorrow.setDate(startOfTomorrow.getDate() + 1)
  const dayStart = startOfToday.getTime()
  const dayEnd = startOfTomorrow.getTime()

  const focusMinutesToday = state.focusSessions
    .filter((session) => {
      if (!session.endTime || session.type === 'break') return false
      const ended = new Date(session.endTime).getTime()
      return ended >= dayStart && ended < dayEnd
    })
    .reduce((total, session) => total + session.duration, 0)

  const tasksDueToday = state.tasks.filter((task) => {
    if (!task.dueDate) return false
    const due = new Date(task.dueDate).getTime()
    return due >= dayStart && due < dayEnd
  }).length

  const tasksDoneToday = state.tasks.filter((task) => {
    if (!task.completedAt) return false
    const completed = new Date(task.completedAt).getTime()
    return completed >= dayStart && completed < dayEnd
  }).length

  const now = Date.now()
  const nextEvent = state.events
    .filter((event) => !event.completed && new Date(event.endTime).getTime() > now)
    .sort((a, b) => new Date(a.startTime).getTime() - new Date(b.startTime).getTime())[0]

  return {
    configured: state.onboardingComplete === true,
    examName: exam?.title ?? '',
    examDateMillis: exam ? new Date(exam.date).getTime() : 0,
    focusMinutesToday,
    dailyGoalMinutes: state.dailyGoal,
    streak: state.progress.currentStreak,
    tasksDueToday,
    tasksDoneToday,
    nextEventTitle: nextEvent?.title ?? '',
    nextEventTime: nextEvent ? format(new Date(nextEvent.startTime), 'HH:mm') : '',
    theme: state.theme,
  }
}

function pushWidgetData(): void {
  if (!Capacitor.isNativePlatform()) return
  try {
    void widget.updateWidgetData(buildWidgetData()).catch(() => {})
  } catch {
    /* widget is optional and may be unavailable in the webview */
  }
}

/** Debounced sync — safe to call from any store change. */
export function queueWidgetSync(): void {
  if (!Capacitor.isNativePlatform()) return
  if (pendingSync) clearTimeout(pendingSync)
  pendingSync = setTimeout(() => {
    pendingSync = null
    pushWidgetData()
  }, SYNC_DEBOUNCE_MS)
}

/**
 * Immediate sync. Used when the app is backgrounded or a session completes,
 * because timers are throttled in the background and the widget would
 * otherwise show stale numbers until the next launch.
 */
export function flushWidgetSync(): void {
  if (pendingSync) {
    clearTimeout(pendingSync)
    pendingSync = null
  }
  pushWidgetData()
}

export async function clearWidgetData(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return
  try {
    await widget.clearWidgetData()
  } catch {
    /* widget is optional */
  }
}

/**
 * Returns (and clears) a navigation request that arrived from a home-screen
 * widget tap. Native side buffers it, so a cold start no longer loses it.
 */
export async function consumePendingWidgetNavigation(): Promise<string | null> {
  if (!Capacitor.isNativePlatform()) return null
  try {
    const result = await widget.getPendingNavigation()
    const target = result?.target
    return typeof target === 'string' && target.length > 0 ? target : null
  } catch {
    return null
  }
}
