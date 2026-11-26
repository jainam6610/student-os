package com.jainam.studentos.focusshield.feature.blocking

import com.jainam.studentos.focusshield.data.DistractionLog

/**
 * Pure helpers for the distraction ledger.
 *
 * The Room database is the single source of truth for blocked-app attempts.
 * This object holds the logic that turns those rows into the shape the UI
 * consumes, kept free of Android and Room dependencies so it can be unit
 * tested directly.
 */
object DistractionLedger {

    /** How many rows the UI asks for by default. */
    const val DEFAULT_LIMIT = 200

    /** Hard ceiling so a malformed request can never pull the whole table. */
    const val MAX_LIMIT = 500

    /** A single blocked-app attempt, as shown in the ledger. */
    data class Entry(
        val id: Long,
        val packageName: String,
        val appName: String,
        val timestamp: Long,
        val sessionId: String?,
        val attempts: Int,
        val continueAnywayUsed: Boolean,
        val blockingMode: String,
        val timeRemainingSeconds: Long
    )

    /** How often one app pulled the user away. */
    data class AppStat(
        val packageName: String,
        val appName: String,
        val count: Int,
        val continueCount: Int
    )

    /** Attempts grouped by the local hour of the day (0-23). */
    data class HourStat(
        val hour: Int,
        val count: Int
    )

    /** Keeps a caller-supplied row limit inside a sane range. */
    fun clampLimit(limit: Int?): Int {
        if (limit == null || limit <= 0) return DEFAULT_LIMIT
        return minOf(limit, MAX_LIMIT)
    }

    /**
     * Normalises raw rows into ledger entries.
     *
     * Rows are returned newest first. A missing app name falls back to the
     * package name so the UI never renders an empty label, and a row without a
     * session (an attempt made outside a focus session) keeps a null session
     * rather than pretending it belonged to one.
     */
    fun toEntries(logs: List<DistractionLog>): List<Entry> {
        return logs
            .sortedByDescending { it.timestamp }
            .map { log ->
                Entry(
                    id = log.id,
                    packageName = log.packageName,
                    appName = log.appName.ifBlank { log.packageName },
                    timestamp = log.timestamp,
                    sessionId = log.sessionId?.takeIf { it.isNotBlank() },
                    attempts = log.attempts.coerceAtLeast(0),
                    continueAnywayUsed = log.continueAnywayUsed,
                    blockingMode = log.blockingMode,
                    timeRemainingSeconds = log.timeRemainingSeconds.coerceAtLeast(0L)
                )
            }
    }

    /** Number of attempts in the given window (inclusive lower bound). */
    fun countSince(logs: List<DistractionLog>, since: Long): Int =
        logs.count { it.timestamp >= since }

    /** Number of attempts where the user chose to continue anyway. */
    fun countBypasses(logs: List<DistractionLog>): Int =
        logs.count { it.continueAnywayUsed }

    /** Number of distinct focus sessions that recorded an attempt. */
    fun countDistinctSessions(logs: List<DistractionLog>): Int =
        logs.mapNotNull { it.sessionId?.takeIf { id -> id.isNotBlank() } }.distinct().size

    /** Number of distinct apps that triggered an attempt. */
    fun countDistinctApps(logs: List<DistractionLog>): Int =
        logs.map { it.packageName }.distinct().size

    /** Most frequent offenders, highest first. */
    fun topApps(logs: List<DistractionLog>, limit: Int = 6): List<AppStat> {
        return logs
            .groupBy { it.packageName to it.appName }
            .map { (key, rows) ->
                AppStat(
                    packageName = key.first,
                    appName = key.second.ifBlank { key.first },
                    count = rows.size,
                    continueCount = rows.count { it.continueAnywayUsed }
                )
            }
            .sortedWith(compareByDescending<AppStat> { it.count }.thenBy { it.appName })
            .take(limit.coerceAtLeast(0))
    }

    /**
     * Attempts grouped by the local hour of the day.
     *
     * The hour is derived in the device's own time zone: an attempt at 09:00
     * local belongs to hour 9 even when the device is far from UTC. Earlier
     * queries bucketed on the raw epoch, which silently reported UTC hours.
     */
    fun byHour(logs: List<DistractionLog>, zone: java.util.TimeZone = java.util.TimeZone.getDefault()): List<HourStat> {
        val formatter = java.text.SimpleDateFormat("H", java.util.Locale.US)
        formatter.timeZone = zone
        val counts = IntArray(24)
        logs.forEach { log ->
            val hour = formatter.format(java.util.Date(log.timestamp)).toIntOrNull() ?: return@forEach
            if (hour in 0..23) counts[hour] += 1
        }
        return counts.mapIndexed { hour, count -> HourStat(hour, count) }.filter { it.count > 0 }
    }
}
