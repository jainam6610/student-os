package com.jainam.studentos.focusshield.feature.blocking

import android.util.Log
import com.jainam.studentos.focusshield.data.DistractionDao
import com.jainam.studentos.focusshield.data.DistractionLog

class DistractionTracker(
    private val distractionDao: DistractionDao
) {
    companion object {
        private const val TAG = "[Room] DistractionTracker"
    }

    suspend fun logDistraction(
        packageName: String,
        appName: String,
        sessionId: String?,
        blockingMode: String = "STANDARD",
        timeRemainingSeconds: Long = 0
    ) {
        val now = System.currentTimeMillis()
        val dayStart = getDayStart(now)
        Log.i(TAG, "logDistraction() pkg=$packageName app=$appName sessionId=$sessionId mode=$blockingMode remaining=${timeRemainingSeconds}s")
        val log = DistractionLog(
            packageName = packageName,
            appName = appName,
            timestamp = now,
            sessionId = sessionId,
            attempts = 1,
            continueAnywayUsed = false,
            blockingMode = blockingMode,
            timeRemainingSeconds = timeRemainingSeconds,
            dayTimestamp = dayStart
        )
        distractionDao.insertLog(log)
        Log.i(TAG, "logDistraction() insert complete for $packageName")
    }

    suspend fun logBypass(
        packageName: String,
        appName: String,
        sessionId: String?,
        blockingMode: String = "STANDARD",
        timeRemainingSeconds: Long = 0
    ) {
        val now = System.currentTimeMillis()
        val dayStart = getDayStart(now)
        Log.i(TAG, "logBypass() pkg=$packageName app=$appName sessionId=$sessionId")
        val log = DistractionLog(
            packageName = packageName,
            appName = appName,
            timestamp = now,
            sessionId = sessionId,
            attempts = 1,
            continueAnywayUsed = true,
            blockingMode = blockingMode,
            timeRemainingSeconds = timeRemainingSeconds,
            dayTimestamp = dayStart
        )
        distractionDao.insertLog(log)
        Log.i(TAG, "logBypass() insert complete for $packageName")
    }

    suspend fun getDistractionCountSince(startTime: Long): Int {
        return distractionDao.getDistractionCountSince(startTime)
    }

    suspend fun getDailyDistractionCount(): Int {
        val now = System.currentTimeMillis()
        val dayStart = getDayStart(now)
        val dayEnd = dayStart + 86_400_000L
        return distractionDao.getDistractionCountForDay(dayStart, dayEnd)
    }

    suspend fun getDailyBypassCount(): Int {
        val now = System.currentTimeMillis()
        val dayStart = getDayStart(now)
        val dayEnd = dayStart + 86_400_000L
        return distractionDao.getBypassCountForDay(dayStart, dayEnd)
    }

    suspend fun getRecentlyBlockedPackages(limit: Int = 20): List<String> {
        val now = System.currentTimeMillis()
        val dayStart = getDayStart(now)
        val dayEnd = dayStart + 86_400_000L
        return distractionDao.getRecentlyBlockedPackages(dayStart, dayEnd, limit)
    }

    /**
     * The distraction ledger: the most recent attempts plus all-time counters.
     *
     * The database is the single source of truth. The counters come from SQL so
     * they stay correct even though only a bounded window of rows is loaded,
     * while the window itself supplies the per-app and per-hour breakdowns.
     */
    suspend fun getLedger(limit: Int? = null): DistractionLedgerSnapshot {
        val boundedLimit = DistractionLedger.clampLimit(limit)
        val logs = distractionDao.getRecentLogs(boundedLimit)
        val now = System.currentTimeMillis()
        val weekStart = now - 7L * 86_400_000L

        return DistractionLedgerSnapshot(
            entries = DistractionLedger.toEntries(logs),
            total = distractionDao.getTotalCount(),
            today = distractionDao.getDistractionCountForDay(getDayStart(now), getDayStart(now) + 86_400_000L),
            week = distractionDao.getDistractionCountSince(weekStart),
            bypasses = distractionDao.getTotalBypassCount(),
            sessionsAffected = distractionDao.getDistinctSessionCount(),
            uniqueApps = distractionDao.getDistinctAppCount(),
            topApps = DistractionLedger.topApps(logs),
            byHour = DistractionLedger.byHour(logs)
        )
    }

    private fun getDayStart(timestamp: Long): Long {
        val cal = java.util.Calendar.getInstance()
        cal.timeInMillis = timestamp
        cal.set(java.util.Calendar.HOUR_OF_DAY, 0)
        cal.set(java.util.Calendar.MINUTE, 0)
        cal.set(java.util.Calendar.SECOND, 0)
        cal.set(java.util.Calendar.MILLISECOND, 0)
        return cal.timeInMillis
    }
}

/**
 * A read-only snapshot of the distraction ledger, ready for the bridge.
 *
 * @param entries the most recent attempts, newest first.
 * @param total every attempt ever recorded.
 * @param today attempts recorded since local midnight.
 * @param week attempts recorded in the last seven days.
 * @param bypasses attempts where the user chose to continue anyway.
 * @param sessionsAffected distinct focus sessions that recorded an attempt.
 * @param uniqueApps distinct apps that triggered an attempt.
 */
data class DistractionLedgerSnapshot(
    val entries: List<DistractionLedger.Entry>,
    val total: Int,
    val today: Int,
    val week: Int,
    val bypasses: Int,
    val sessionsAffected: Int,
    val uniqueApps: Int,
    val topApps: List<DistractionLedger.AppStat>,
    val byHour: List<DistractionLedger.HourStat>
)
