package app.mirachbudget.android.core.networking

import java.time.Instant

/**
 * App-owned model of "Cartolas subidas" (`GET /api/ingestas`). Screens use it, never the generated
 * types. Mirrors `CartolaSubida` on iOS.
 */
data class CartolaSubida(
    val id: String,
    /** `null` when a failed import never resolved the bank. */
    val banco: String?,
    val nombreArchivo: String,
    val estado: Estado,
    /** The server's reason; only a failed import has one. */
    val motivoFallo: String?,
    /** The day of the import, read in UTC like every date the API sends. */
    val fecha: Instant,
    val totalTransacciones: Int,
) {
    enum class Estado { Procesada, Fallida }
}

/**
 * One import with what it brought in (`GET /api/ingestas/{id}`). Money in whole pesos. A failed
 * import has no period and no [movimientos].
 */
data class CartolaDetalle(
    val cartola: CartolaSubida,
    val desde: Instant?,
    val hasta: Instant?,
    val totalCargos: Long,
    val totalAbonos: Long,
    val movimientos: List<MovimientoCartola>,
)

/** A movement of an import: a [cargo] is an expense, an [abono] an income; the other side is 0. */
data class MovimientoCartola(
    val id: String,
    val fecha: Instant,
    val descripcion: String,
    val cargo: Long,
    val abono: Long,
    /** `null` when the movement has no category. */
    val categoria: String?,
    val ignorado: Boolean,
    val sobregiro: Boolean,
    val traspaso: Boolean,
) {
    /** Marked and listed, but left out of the totals: the amount is muted. */
    val outsideTotals: Boolean get() = ignorado || sobregiro || traspaso
}

/** 404 on `GET` or `DELETE /api/ingestas/{id}`: it does not exist or is not the user's (the API does not say which). */
class CartolaNotFoundException : Exception("Cartola not found")
