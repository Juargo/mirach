package app.mirachbudget.android.core.networking

import java.time.Instant

/** The month's incomes (`GET /api/ingresos/mes`): the API's total and count, and every income. */
data class IngresosMes(
    /** The response does not carry its month: it is the one the app asked for. */
    val periodo: Periodo,
    /** Sum of the incomes, whole pesos, as the API computed it. */
    val total: Long,
    val conteo: Int,
    /** All of the month in the server's order (oldest first); never paged. */
    val transacciones: List<Ingreso>,
)

/** One income of the month. */
data class Ingreso(
    val id: String,
    val fecha: Instant,
    val descripcion: String,
    /** The bank name as the API sends it, or «Manual». */
    val origen: String,
    /** Whole pesos. */
    val monto: Long,
    /** MOV-04: listed, but counted in no total. */
    val ignorado: Boolean = false,
    /** Rule 15: an automatic credit from the overdraft line. Listed with its mark, counted in no total. */
    val sobregiro: Boolean = false,
    /** Rule 4: one side of a confirmed own-account transfer. Listed with its mark, counted in no total. */
    val traspaso: Boolean = false,
) {
    /** Ignored, an overdraft credit or a transfer: shown muted, because it counts in no total. */
    val outsideTotals: Boolean get() = ignorado || sobregiro || traspaso

    /** Typed by hand (MOV-02): the only kind that can be deleted (MOV-10). */
    val isManual: Boolean get() = origen == MovimientoBucket.ORIGEN_MANUAL
}
