package app.mirachbudget.android.features.registromanual

import java.time.LocalDate
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class FechaPickerTest {
    private val today = LocalDate.of(2026, 12, 11)

    @Test
    fun aDateRoundTripsThroughThePickersUtcMidnight() {
        assertEquals(1_796_947_200_000, FechaPicker.toMillis(today))
        assertEquals(today, FechaPicker.fromMillis(FechaPicker.toMillis(today)))
    }

    @Test
    fun theDayOfThePickerIsTheDayItShowsWhateverTheLocalZone() {
        // 23:59 UTC of the 10th is still the 10th.
        assertEquals(LocalDate.of(2026, 12, 10), FechaPicker.fromMillis(FechaPicker.toMillis(today) - 1))
    }

    @Test
    fun todayAndThePastAreOfferedButTomorrowIsNot() {
        assertTrue(FechaPicker.isSelectable(FechaPicker.toMillis(today), today))
        assertTrue(FechaPicker.isSelectable(FechaPicker.toMillis(today.minusYears(3)), today))
        assertFalse(FechaPicker.isSelectable(FechaPicker.toMillis(today.plusDays(1)), today))
    }

    @Test
    fun noFutureYearIsOffered() {
        assertTrue(FechaPicker.isSelectableYear(2026, today))
        assertFalse(FechaPicker.isSelectableYear(2027, today))
    }
}
