import assert from 'node:assert/strict'
import test from 'node:test'
import { useStore } from '../lib/store/index.ts'
import { migrateStoreState } from '../lib/store/migrations.ts'
import {
  normalizeAccessibilityServiceStatus,
  normalizeDeepLockAccessibilityStatus,
} from '../lib/deep-lock/plugin.ts'
import {
  emptyDistractionLedger,
  normalizeDistractionLedger,
  normalizeLedgerEntry,
} from '../lib/deep-lock/ledger.ts'

const initialState = useStore.getInitialState()
const persistedFields = Object.keys(useStore.persist.getOptions().partialize(initialState))

assert.ok(
  !persistedFields.includes('accessibilityServiceEnabled'),
  'accessibility service state is device state and must not be persisted',
)
assert.ok(
  !persistedFields.includes('accessibilityServiceRunning'),
  'accessibility service runtime state is device state and must not be persisted',
)
assert.ok(
  !persistedFields.includes('distractions'),
  'the distraction ledger lives in the native database and must not be persisted twice',
)
assert.ok(
  !persistedFields.includes('distractionLedger'),
  'the mirrored ledger is a cache of the native database and must not be persisted',
)

const fixtures = [
  {
    version: 5,
    state: {
      userName: 'v5 student', tasks: [{ id: 'task-5', title: 'Legacy task' }],
      progress: { xp: 25 }, habits: [{ id: 'habit-5', completedDates: ['2026-10-20'] }],
      focusSessions: [{ id: 'session-5', startTime: new Date('2026-10-20T10:00:00Z'), duration: 12, targetDuration: 30, completed: true }],
      events: [{ id: 'event-5', title: 'Legacy event', startTime: new Date('2026-10-21T10:00:00Z'), endTime: new Date('2026-10-21T11:00:00Z') }],
    },
  },
  {
    version: 10,
    state: {
      userName: 'v10 student', tasks: [{ id: 'task-10', title: 'Task', status: 'todo' }],
      habits: [{ id: 'habit-10', completedDates: [] }], focusSessions: [], events: [],
      exams: [{ id: 'exam-10', title: 'Exam', date: new Date('2026-11-01') }], assignments: [],
    },
  },
  {
    version: 17,
    state: {
      userName: 'v17 student', tasks: [], habits: [], focusSessions: [], events: [],
      syllabus: { subjects: [{ id: 'math', topics: [{ id: 'limits', title: 'Limits' }] }] },
      exams: [{ id: 'exam-17', title: 'Exam', date: new Date('2026-11-02') }], assignments: [],
    },
  },
  {
    version: 27,
    state: {
      userName: 'store student', tasks: [], habits: [], focusSessions: [], events: [],
      exams: [], assignments: [], sessionBlockedApps: ['com.example.focus'],
    },
  },
]

function assertTypeMatchesDefault(field, actual, expected) {
  if (Array.isArray(expected)) {
    assert.ok(Array.isArray(actual), `${field} must remain an array`)
  } else if (expected instanceof Date) {
    assert.ok(actual instanceof Date, `${field} must remain a Date`)
  } else if (expected === null) {
    assert.ok(actual === null || (typeof actual === 'object' && !Array.isArray(actual)), `${field} must be nullable object data`)
  } else if (expected && typeof expected === 'object') {
    assert.ok(actual && typeof actual === 'object' && !Array.isArray(actual), `${field} must remain an object`)
  } else {
    assert.equal(typeof actual, typeof expected, `${field} must be ${typeof expected}`)
  }
}

for (const fixture of fixtures) {
  test(`schema v${fixture.version} migrates through the current schema`, () => {
    const migrated = migrateStoreState(structuredClone(fixture.state), fixture.version)
    const finalState = { ...initialState, ...migrated }
    for (const field of persistedFields) {
      assert.ok(Object.hasOwn(finalState, field), `missing current persisted field ${field}`)
      assertTypeMatchesDefault(field, finalState[field], initialState[field])
    }
    assert.ok(Array.isArray(finalState.tasks))
    assert.ok(Array.isArray(finalState.habits))
    assert.ok(Array.isArray(finalState.focusSessions))
    assert.ok(Array.isArray(finalState.events))
    assert.ok(Array.isArray(finalState.exams))
    assert.ok(Array.isArray(finalState.assignments))
    assert.ok(Array.isArray(finalState.sessionBlockedApps))
  })
}

test('v5 focus sessions receive the status migration', () => {
  const migrated = migrateStoreState(structuredClone(fixtures[0].state), 5)
  assert.equal(migrated.focusSessions[0].status, 'completed')
})

test('v17 syllabus subjects migrate topics into chapters', () => {
  const migrated = migrateStoreState(structuredClone(fixtures[2].state), 17)
  assert.equal(migrated.syllabus.subjects[0].chapters[0].topics[0].id, 'limits')
})

test('v28 turns the screen-reading content filters off', () => {
  // Shorts/Reels/adult/study-mode inspect the accessibility view tree (text,
  // content descriptions, view IDs, bounds). v28 opts every install out.
  const migrated = migrateStoreState(
    { blockShorts: true, blockReels: true, blockAdultWebsites: true, youtubeStudyMode: true },
    27,
  )
  assert.equal(migrated.blockShorts, false)
  assert.equal(migrated.blockReels, false)
  assert.equal(migrated.blockAdultWebsites, false)
  assert.equal(migrated.youtubeStudyMode, false)

  // Whole-app lists are untouched by that migration.
  const withBlocks = migrateStoreState({ blockShorts: true, alwaysBlockedApps: ['com.google.android.youtube'] }, 27)
  assert.deepEqual(withBlocks.alwaysBlockedApps, ['com.google.android.youtube'])
})

test('v29 clears stale persisted accessibility state', () => {
  const migrated = migrateStoreState(
    {
      accessibilityServiceEnabled: false,
      accessibilityServiceRunning: false,
      focusShieldMode: 'deep-lock',
    },
    28,
  )
  assert.equal(migrated.accessibilityServiceEnabled, null)
  assert.equal(migrated.accessibilityServiceRunning, null)
  assert.equal(migrated.focusShieldMode, 'deep-lock')
})

test('an unavailable accessibility read remains unknown instead of disabled', () => {
  const dedicated = normalizeAccessibilityServiceStatus({
    enabled: false,
    serviceRunning: false,
    status: 'unavailable',
    checkedAt: 123,
  })
  assert.equal(dedicated.status, 'unavailable')
  assert.equal(dedicated.enabled, false)

  const aggregate = normalizeDeepLockAccessibilityStatus({
    accessibilityEnabled: false,
    accessibilityStatus: 'unavailable',
    accessibilityCheckedAt: 123,
  })
  assert.equal(aggregate.accessibilityStatus, 'unavailable')
  assert.equal(aggregate.accessibilityEnabled, null)
})

test('v30 drops the stale persisted distraction array', () => {
  // The persisted array was never written to — no caller existed — so it only
  // ever held an empty list. The ledger now comes from the native database.
  const migrated = migrateStoreState(
    {
      distractions: [
        { id: 'old', sessionId: 's', packageName: 'com.example', appName: 'Example', timestamp: 1, resolved: false, duration: 0 },
      ],
      focusShieldMode: 'deep-lock',
    },
    29,
  )
  assert.equal(Object.hasOwn(migrated, 'distractions'), false)
  assert.equal(migrated.focusShieldMode, 'deep-lock')
})

test('the ledger store state starts unavailable, not empty-but-valid', () => {
  const ledger = useStore.getState().distractionLedger
  assert.equal(ledger.available, false)
  assert.equal(ledger.total, 0)
  assert.equal(ledger.entries.length, 0)
})

test('an unavailable ledger is never presented as a valid empty history', () => {
  const unavailable = emptyDistractionLedger()
  assert.equal(unavailable.available, false)
  assert.equal(unavailable.total, 0)

  const normalized = normalizeDistractionLedger({ available: false, entries: [], total: 0 })
  assert.equal(normalized.available, false)
})

test('the ledger normalizer keeps real rows and drops malformed ones', () => {
  const ledger = normalizeDistractionLedger({
    available: true,
    entries: [
      {
        id: 7,
        packageName: 'com.example.app',
        appName: 'Example',
        timestamp: 1_700_000_000_000,
        sessionId: 'session-1',
        attempts: 2,
        continueAnywayUsed: true,
        blockingMode: 'STRICT',
        timeRemainingSeconds: 900,
      },
      { id: 8, packageName: '', appName: 'No package' },
      null,
    ],
    total: 12,
    today: 3,
    week: 5,
    bypasses: 1,
    sessionsAffected: 2,
    uniqueApps: 4,
    topApps: [
      { packageName: 'com.example.app', appName: 'Example', count: 3, continueCount: 1 },
      { appName: 'No package', count: 1, continueCount: 0 },
    ],
    byHour: [
      { hour: 9, count: 2 },
      { hour: 99, count: 1 },
    ],
  })

  assert.equal(ledger.available, true)
  assert.equal(ledger.entries.length, 1)
  assert.equal(ledger.entries[0].packageName, 'com.example.app')
  assert.equal(ledger.entries[0].sessionId, 'session-1')
  assert.equal(ledger.entries[0].continueAnywayUsed, true)
  assert.equal(ledger.total, 12)
  assert.equal(ledger.today, 3)
  assert.equal(ledger.week, 5)
  assert.equal(ledger.bypasses, 1)
  assert.equal(ledger.sessionsAffected, 2)
  assert.equal(ledger.uniqueApps, 4)
  // A top-app row without a package is dropped; it cannot be identified.
  assert.equal(ledger.topApps.length, 1)
  // An hour outside 0-23 is dropped.
  assert.equal(ledger.byHour.length, 1)
  assert.equal(ledger.byHour[0].hour, 9)
})

test('a ledger entry without a session keeps null instead of an empty string', () => {
  const entry = normalizeLedgerEntry({ id: 1, packageName: 'com.example', appName: '', sessionId: '' })
  assert.equal(entry.sessionId, null)
  // A blank app name falls back to the package name.
  assert.equal(entry.appName, 'com.example')
})
