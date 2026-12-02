export type SetupTheme = 'light' | 'dark' | 'amoled'
export type SetupFontSize = 'small' | 'medium' | 'large'

export const SETUP_ACCENT_COLORS = ['purple', 'blue', 'green', 'orange', 'pink', 'teal'] as const
export type SetupAccentColor = (typeof SETUP_ACCENT_COLORS)[number]

export const ACCENT_SWATCHES: Record<SetupAccentColor, string> = {
  purple: '#7c4dff',
  blue: '#448aff',
  green: '#4caf50',
  orange: '#ff9800',
  pink: '#e91e63',
  teal: '#009688',
}

export const SETUP_FOCUS_DURATIONS = [30, 45, 60, 90, 120] as const

/**
 * Everything the two-page setup collects. Every field is optional — the
 * defaults below are exactly the app defaults, so skipping setup leaves the
 * app in the same state it would ship in.
 */
export type SetupDraft = {
  name: string
  exam: string
  examDate: string
  loadSyllabus: boolean
  dailyGoal: number
  focusDuration: number
  theme: SetupTheme
  accentColor: SetupAccentColor
  fontSize: SetupFontSize
  notificationsEnabled: boolean
  showExamCountdown: boolean
  wakeTime: string
  sleepTime: string
  studyStyle: 'deep-work' | 'consistent' | 'sprint' | 'night-owl'
}

export const DEFAULT_SETUP_DRAFT: SetupDraft = {
  name: '',
  exam: 'other',
  examDate: '',
  loadSyllabus: true,
  dailyGoal: 120,
  focusDuration: 60,
  theme: 'dark',
  accentColor: 'purple',
  fontSize: 'medium',
  notificationsEnabled: true,
  showExamCountdown: true,
  wakeTime: '06:30',
  sleepTime: '22:30',
  studyStyle: 'deep-work',
}
