package app.mirachbudget.android.core.networking

import java.time.LocalDate

/** What the home screen says about a month (`GET /api/resumen/lectura`). Every item may be absent. */
data class LecturaMes(
    /** Day of the last movement of the period; null when it has none. */
    val datosHasta: LocalDate?,
    /** The phrase of the month, worded by the API and shown as is; null without income base. */
    val frase: String?,
    /** Whole pesos of income not assigned to any block (never negative); null without income base. */
    val sinGastar: Long?,
)
