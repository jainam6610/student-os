import { useStore } from '@/lib/store'
import { getPresetSyllabus } from '@/data/syllabus-presets'
import {
  DEFAULT_SETUP_DRAFT,
  SETUP_ACCENT_COLORS,
  type SetupDraft,
} from '@/hooks/use-onboarding'

const EXAM_SETUP = {
  jee: { label: 'JEE', preset: 'jee' },
  neet: { label: 'NEET', preset: 'neet' },
  'class-10': { label: 'Class 10', preset: 'class10' },
  'class-12': { label: 'Class 12', preset: 'class12' },
  upsc: { label: 'UPSC', preset: '' },
  other: { label: 'Other', preset: '' },
} as const

const THEMES = ['light', 'dark', 'amoled'] as const
const FONT_SIZES = ['small', 'medium', 'large'] as const
const STUDY_STYLES = ['deep-work', 'consistent', 'sprint', 'night-owl'] as const
const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/

function clamp(value: unknown, min: number, max: number, fallback: number): number {
  const numeric = typeof value === 'number' ? value : Number(value)
  if (!Number.isFinite(numeric)) return fallback
  return Math.min(max, Math.max(min, Math.round(numeric)))
}

function oneOf<T extends string>(value: unknown, allowed: readonly T[], fallback: T): T {
  return allowed.includes(value as T) ? (value as T) : fallback
}

function time(value: unknown, fallback: string): string {
  return typeof value === 'string' && TIME_PATTERN.test(value) ? value : fallback
}

/**
 * Applies the one-page setup draft to the store.
 *
 * Every field is optional: anything missing or invalid falls back to the app
 * default, so this is safe to call with a partial or stale persisted draft.
 */
export function completeWorkspaceSetup(setup: SetupDraft): void {
  const store = useStore.getState()
  const draft = { ...DEFAULT_SETUP_DRAFT, ...setup } as SetupDraft
  const exam = EXAM_SETUP[draft.exam as keyof typeof EXAM_SETUP] ?? EXAM_SETUP.other
  const dailyGoal = clamp(draft.dailyGoal, 15, 600, DEFAULT_SETUP_DRAFT.dailyGoal)
  const focusDuration = clamp(draft.focusDuration, 10, 240, DEFAULT_SETUP_DRAFT.focusDuration)

  store.setUserName(String(draft.name ?? '').trim().slice(0, 50) || 'Student')
  store.setAcademicGoal(draft.exam === 'other' ? '' : exam.label)
  store.setStudyStyle(oneOf(draft.studyStyle, STUDY_STYLES, DEFAULT_SETUP_DRAFT.studyStyle))
  store.setDailyGoal(dailyGoal)
  store.setPreferredFocusDuration(focusDuration)
  store.setPlannerSettings({
    wakeTime: time(draft.wakeTime, DEFAULT_SETUP_DRAFT.wakeTime),
    bedTime: time(draft.sleepTime, DEFAULT_SETUP_DRAFT.sleepTime),
  })
  store.setTheme(oneOf(draft.theme, THEMES, DEFAULT_SETUP_DRAFT.theme))
  store.setAccentColor(oneOf(draft.accentColor, SETUP_ACCENT_COLORS, DEFAULT_SETUP_DRAFT.accentColor))
  store.setFontSize(oneOf(draft.fontSize, FONT_SIZES, DEFAULT_SETUP_DRAFT.fontSize))
  store.setTimerSettings({
    notificationEnabled: draft.notificationsEnabled !== false,
    vibrationEnabled: draft.notificationsEnabled !== false,
  })
  store.setShowExamCountdownOnStartup(draft.showExamCountdown !== false)
  store.setMainChallenge('')
  store.setMotivationStyle('calm')

  if (draft.examDate) {
    const date = new Date(`${draft.examDate}T12:00:00`)
    if (!Number.isNaN(date.getTime())) {
      store.setExamDate(date)
      store.addExam({
        title: draft.exam === 'other' ? 'Exam' : exam.label,
        subject: exam.label,
        date,
        time: '00:00',
        maxMarks: 100,
        preparationStatus: 'not-started',
        difficulty: 'medium',
        reminder: false,
        isPinned: true,
      })
    }
  } else {
    store.setExamDate(null)
  }

  if (draft.loadSyllabus !== false && exam.preset) {
    const syllabus = getPresetSyllabus(exam.preset)
    if (syllabus) store.setSyllabus(syllabus)
  } else {
    store.setSyllabus(null)
  }

  store.setOnboardingComplete(true)
}
