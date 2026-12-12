package app.mirachbudget.android.core.networking

import java.time.LocalDate

/**
 * A movement typed by hand (MOV-02), as `POST /api/movimientos` takes it. [monto] is whole pesos,
 * always positive: the type says whether it is income or spending. A [Gasto] sends the bucket of its
 * category; an [Ingreso] sends neither bucket nor category (the server refuses both).
 */
sealed interface NuevoMovimientoManual {
    val fecha: LocalDate
    val descripcion: String
    val monto: Long

    data class Gasto(
        override val fecha: LocalDate,
        override val descripcion: String,
        override val monto: Long,
        val categoria: CategoriaCatalogo,
    ) : NuevoMovimientoManual

    data class Ingreso(
        override val fecha: LocalDate,
        override val descripcion: String,
        override val monto: Long,
    ) : NuevoMovimientoManual
}

/** Why a manual movement was refused. 401 goes through the session relay. */
sealed class MovimientoManualException(message: String) : Exception(message) {
    /** 400: [code] names the cause (`FECHA_FUTURA`, `DESCRIPCION_VACIA`, ...); `null` when the server sent none. */
    class Rechazado(val code: String?) : MovimientoManualException(code ?: "400")

    /** 403 `PLAN_PLUS_REQUERIDO`: the free plan does not reach the month asked for. Nothing was written. */
    class PlusRequerido : MovimientoManualException("PLAN_PLUS_REQUERIDO")
}
