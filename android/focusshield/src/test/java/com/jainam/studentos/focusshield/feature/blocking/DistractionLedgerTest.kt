package com.jainam.studentos.focusshield.feature.blocking

import com.jainam.studentos.focusshield.data.DistractionLog
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import java.util.Calendar
import java.util.TimeZone

/**
 * Unit tests for the pure ledger helpers.
 *
 * These cover the rules the UI depends on: a bounded read, local-time hour
 * bucketing (the old SQL bucketed on the raw epoch and reported UTC hours),
 * and counters that never claim a session or a bypass that did not happen.
 */
class DistractionLedgerTest {

    private fun log(
        id: Long = 0,
        packageName: String = "com.example.app",
        appName: String = "Example",
        timestamp: Long = 1_700_000_000_000L,
        sessionId: String? = "session-1",
        attempts: Int = 1,
        continueAnywayUsed: Boolean = false,
        blockingMode: String = "STANDARD",
    ) = DistractionLog(
        id = id,
        packageName = packageName,
        appName = appName,
        timestamp = timestamp,
        sessionId = sessionId,
        attempts = attempts,
        continueAnywayUsed = continueAnywayUsed,
        blockingMode = blockingMode,
        timeRemainingSeconds = 0,
        dayTimestamp = timestamp,
    )

    /** A timestamp at the given local hour in the given zone. */
    private fun localTimestamp(
        year: Int,
        month: Int,
        day: Int,
        hour: Int,
        zone: TimeZone,
    ): Long {
        val calendar = Calendar.getInstance(zone)
        calendar.clear()
        calendar.set(year, month, day, hour, 0, 0)
        return calendar.timeInMillis
    }

    @Test
    fun clampLimitKeepsTheReadBounded() {
        assertEquals(DistractionLedger.DEFAULT_LIMIT, DistractionLedger.clampLimit(null))
        assertEquals(DistractionLedger.DEFAULT_LIMIT, DistractionLedger.clampLimit(0))
        assertEquals(DistractionLedger.DEFAULT_LIMIT, DistractionLedger.clampLimit(-5))
        assertEquals(10, DistractionLedger.clampLimit(10))
        assertEquals(DistractionLedger.MAX_LIMIT, DistractionLedger.clampLimit(10_000))
    }

    @Test
    fun entriesAreNewestFirstAndFallBackToThePackageName() {
        val older = log(id = 1, timestamp = 1_000L, appName = "")
        val newer = log(id = 2, timestamp = 2_000L)

        val entries = DistractionLedger.toEntries(listOf(older, newer))

        assertEquals(2, entries.size)
        assertEquals(2L, entries[0].id)
        assertEquals(1L, entries[1].id)
        // A blank app name must never render as an empty label.
        assertEquals("com.example.app", entries[1].appName)
    }

    @Test
    fun entriesKeepNoSessionAsNull() {
        val entries = DistractionLedger.toEntries(listOf(log(sessionId = null)))
        assertNull(entries[0].sessionId)

        val blank = DistractionLedger.toEntries(listOf(log(sessionId = "  ")))
        assertNull(blank[0].sessionId)
    }

    @Test
    fun entriesClampNegativeCounters() {
        val entries = DistractionLedger.toEntries(listOf(log(attempts = -3)))
        assertEquals(0, entries[0].attempts)
        assertEquals(0L, entries[0].timeRemainingSeconds)
    }

    @Test
    fun hoursAreBucketedInLocalTimeNotUtc() {
        val zone = TimeZone.getTimeZone("Asia/Kolkata")
        // 03:00 UTC is 08:30 in Asia/Kolkata (+05:30), so it belongs to hour 8
        // locally and hour 3 in UTC.
        val timestamp = localTimestamp(2026, Calendar.NOVEMBER, 26, 3, TimeZone.getTimeZone("UTC"))
        val log = log(timestamp = timestamp)

        val utcHours = DistractionLedger.byHour(listOf(log), TimeZone.getTimeZone("UTC"))
        val localHours = DistractionLedger.byHour(listOf(log), zone)

        assertEquals(1, utcHours.size)
        assertEquals(3, utcHours[0].hour)
        assertEquals(1, localHours.size)
        assertEquals(8, localHours[0].hour)
        assertEquals(1, localHours[0].count)
    }

    @Test
    fun hoursSkipEmptyBucketsAndCountAttempts() {
        val zone = TimeZone.getTimeZone("UTC")
        val nine = localTimestamp(2026, Calendar.NOVEMBER, 26, 9, zone)
        val logs = listOf(log(timestamp = nine), log(timestamp = nine + 1000), log(timestamp = nine + 2000))

        val hours = DistractionLedger.byHour(logs, zone)

        assertEquals(1, hours.size)
        assertEquals(9, hours[0].hour)
        assertEquals(3, hours[0].count)
    }

    @Test
    fun topAppsRankByFrequencyAndCountBypasses() {
        val logs = listOf(
            log(packageName = "com.a", appName = "A"),
            log(packageName = "com.a", appName = "A", continueAnywayUsed = true),
            log(packageName = "com.b", appName = "B"),
            log(packageName = "com.c", appName = "C"),
        )

        val top = DistractionLedger.topApps(logs)

        assertEquals(3, top.size)
        assertEquals("com.a", top[0].packageName)
        assertEquals(2, top[0].count)
        assertEquals(1, top[0].continueCount)
        assertEquals("com.b", top[1].packageName)
    }

    @Test
    fun topAppsHonourTheRequestedLimit() {
        val logs = listOf(
            log(packageName = "com.a"),
            log(packageName = "com.b"),
            log(packageName = "com.c"),
        )

        assertEquals(2, DistractionLedger.topApps(logs, limit = 2).size)
        assertEquals(0, DistractionLedger.topApps(logs, limit = 0).size)
    }

    @Test
    fun countersNeverInventSessionsOrBypasses() {
        val logs = listOf(
            log(sessionId = "session-1"),
            log(sessionId = "session-1"),
            log(sessionId = "session-2", continueAnywayUsed = true),
            log(sessionId = null),
        )

        assertEquals(4, DistractionLedger.countSince(logs, 0L))
        assertEquals(1, DistractionLedger.countBypasses(logs))
        assertEquals(2, DistractionLedger.countDistinctSessions(logs))
        assertEquals(1, DistractionLedger.countDistinctApps(logs))
    }

    @Test
    fun countSinceRespectsTheLowerBound() {
        val logs = listOf(log(timestamp = 1_000L), log(timestamp = 5_000L))

        assertEquals(2, DistractionLedger.countSince(logs, 1_000L))
        assertEquals(1, DistractionLedger.countSince(logs, 5_000L))
        assertEquals(0, DistractionLedger.countSince(logs, 5_001L))
    }

    @Test
    fun bypassesAreOnlyCountedWhenTheUserContinuedAnyway() {
        assertFalse(log(continueAnywayUsed = false).continueAnywayUsed)
        assertTrue(log(continueAnywayUsed = true).continueAnywayUsed)
        assertEquals(0, DistractionLedger.countBypasses(listOf(log(continueAnywayUsed = false))))
    }
}
