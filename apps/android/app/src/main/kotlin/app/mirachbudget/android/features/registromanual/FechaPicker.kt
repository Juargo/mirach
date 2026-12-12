package app.mirachbudget.android.features.registromanual

import java.time.Instant
import java.time.LocalDate
import java.time.ZoneOffset

/**
 * What Material's date picker needs from a [LocalDate]: it speaks UTC midnight in milliseconds, so the
 * day on screen is the day picked whatever the device's zone. Nothing after [today] is offered.
 */
object FechaPicker {
    fun toMillis(date: LocalDate): Long = date.atStartOfDay(ZoneOffset.UTC).toInstant().toEpochMilli()

    fun fromMillis(millis: Long): LocalDate = Instant.ofEpochMilli(millis).atZone(ZoneOffset.UTC).toLocalDate()

    fun isSelectable(millis: Long, today: LocalDate): Boolean = !fromMillis(millis).isAfter(today)

    fun isSelectableYear(year: Int, today: LocalDate): Boolean = year <= today.year
}
