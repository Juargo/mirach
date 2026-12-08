package app.mirachbudget.android.features.onboarding

import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.input.OffsetMapping
import androidx.compose.ui.text.input.TransformedText
import androidx.compose.ui.text.input.VisualTransformation

/**
 * What the person types in a peso field: digits only, shown with the thousands separator. Whole
 * pesos, exact integers; never floating point.
 */
object PesoInput {
    /** Far above any monthly income and far below what a [Long] holds. */
    const val MAX_DIGITS = 12

    /** Keeps the ASCII digits (pasted text may carry `$`, dots or spaces), drops leading zeros and anything past [MAX_DIGITS]. */
    fun digits(text: String): String = text.filter { it in '0'..'9' }.trimStart('0').take(MAX_DIGITS)

    /** `null` for an empty field. */
    fun amount(digits: String): Long? = digits(digits).toLongOrNull()

    /** `1.200.000`; empty stays empty. */
    fun display(digits: String): String = digits.reversed().chunked(3).joinToString(".").reversed()

    /** How many separators [display] puts before the digit at [index] (a cursor after a separator counts it). */
    private fun separatorsUpTo(index: Int, length: Int): Int = (1..index).count { it < length && (length - it) % 3 == 0 }

    /** Shows the digits grouped while the field keeps only the digits, with the cursor mapped across the separators. */
    val thousands = VisualTransformation { text ->
        val length = text.length
        val shown = display(text.text)
        TransformedText(
            AnnotatedString(shown),
            object : OffsetMapping {
                override fun originalToTransformed(offset: Int): Int = offset + separatorsUpTo(offset, length)

                override fun transformedToOriginal(offset: Int): Int =
                    (0..length).lastOrNull { originalToTransformed(it) <= offset } ?: 0
            },
        )
    }
}
