package app.mirachbudget.android.features.ingresos

import app.mirachbudget.android.core.networking.Periodo

/**
 * One opening of "Ingresos del mes" from the Resumen: the Resumen's month and an id of its own, so
 * each opening gets a fresh view model. [saved] is what a `rememberSaveable` keeps across a rotation.
 */
data class IngresosOpening(val periodo: Periodo, val id: String) {
    val saved: String get() = "${periodo.apiValue}|$id"

    companion object {
        fun restore(saved: String): IngresosOpening? {
            val parts = saved.split("|")
            if (parts.size != 2) return null
            val periodo = Periodo.parse(parts[0]) ?: return null
            return IngresosOpening(periodo, parts[1])
        }
    }
}
