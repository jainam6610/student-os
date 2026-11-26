package com.jainam.studentos.focusshield.data

import androidx.room.Dao
import androidx.room.Insert
import androidx.room.Query

@Dao
interface DistractionDao {
    /**
     * The most recent rows, newest first. Always bounded: the UI must never
     * pull the whole table into memory.
     */
    @Query("SELECT * FROM distraction_logs ORDER BY timestamp DESC LIMIT :limit")
    suspend fun getRecentLogs(limit: Int): List<DistractionLog>

    @Insert
    suspend fun insertLog(log: DistractionLog)

    @Query("SELECT COUNT(*) FROM distraction_logs WHERE timestamp >= :startTime")
    suspend fun getDistractionCountSince(startTime: Long): Int

    @Query("SELECT COUNT(*) FROM distraction_logs WHERE dayTimestamp >= :dayStart AND dayTimestamp < :dayEnd")
    suspend fun getDistractionCountForDay(dayStart: Long, dayEnd: Long): Int

    @Query("SELECT COUNT(*) FROM distraction_logs WHERE dayTimestamp >= :dayStart AND dayTimestamp < :dayEnd AND continueAnywayUsed = 1")
    suspend fun getBypassCountForDay(dayStart: Long, dayEnd: Long): Int

    @Query("SELECT packageName, appName, COUNT(*) as count, SUM(CASE WHEN continueAnywayUsed THEN 1 ELSE 0 END) as continueCount FROM distraction_logs GROUP BY packageName, appName ORDER BY count DESC LIMIT :limit")
    suspend fun getMostDistractingApps(limit: Int): List<AppDistractionStat>

    @Query("SELECT packageName, appName, COUNT(*) as count, SUM(CASE WHEN continueAnywayUsed THEN 1 ELSE 0 END) as continueCount FROM distraction_logs WHERE dayTimestamp >= :dayStart AND dayTimestamp < :dayEnd GROUP BY packageName, appName ORDER BY count DESC LIMIT :limit")
    suspend fun getMostDistractingAppsForDay(dayStart: Long, dayEnd: Long, limit: Int): List<AppDistractionStat>

    // Ledger aggregates. These are all-time counters computed by SQLite so the
    // numbers stay truthful even when the UI only loads a bounded window.
    //
    // There is deliberately no hour-bucketing query here: bucketing on the raw
    // epoch reports UTC hours, not the user's local time. The ledger computes
    // local hours in DistractionLedger.byHour instead.

    @Query("SELECT COUNT(*) FROM distraction_logs")
    suspend fun getTotalCount(): Int

    @Query("SELECT COUNT(*) FROM distraction_logs WHERE continueAnywayUsed = 1")
    suspend fun getTotalBypassCount(): Int

    @Query("SELECT COUNT(DISTINCT sessionId) FROM distraction_logs WHERE sessionId IS NOT NULL AND sessionId != ''")
    suspend fun getDistinctSessionCount(): Int

    @Query("SELECT COUNT(DISTINCT packageName) FROM distraction_logs")
    suspend fun getDistinctAppCount(): Int

    @Query("SELECT DISTINCT packageName FROM distraction_logs WHERE dayTimestamp >= :dayStart AND dayTimestamp < :dayEnd ORDER BY timestamp DESC LIMIT :limit")
    suspend fun getRecentlyBlockedPackages(dayStart: Long, dayEnd: Long, limit: Int): List<String>

    @Query("SELECT SUM(attempts) FROM distraction_logs WHERE sessionId = :sessionId")
    suspend fun getTotalAttemptsForSession(sessionId: String): Int
}

data class AppDistractionStat(
    val packageName: String,
    val appName: String,
    val count: Int,
    val continueCount: Int
)
