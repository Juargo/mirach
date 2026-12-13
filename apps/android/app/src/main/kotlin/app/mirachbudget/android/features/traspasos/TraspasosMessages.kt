package app.mirachbudget.android.features.traspasos

import app.mirachbudget.android.core.formatting.Format
import app.mirachbudget.android.core.networking.TraspasoMovimiento
import app.mirachbudget.android.core.networking.TraspasoSugerido
import app.mirachbudget.android.features.movimientos.MovimientosMessages

/**
 * The words of screen 25 «Confirmar traspaso propio» (rule 4) and of its entry points, in the Spanish the
 * spec quotes. Load errors follow the pattern of the other lists; the «Traspaso» mark and its spoken text
 * live with the other row marks in `DetalleBucketMessages`.
 */
object TraspasosMessages {
    const val TITLE = "Confirmar traspaso propio"
    const val INTRO = "Estos movimientos parecen un traspaso entre tus cuentas. Si lo confirmas, no cuentan como ingreso ni gasto."
    const val EMPTY = "No hay traspasos por confirmar este mes."
    const val LOADING = "Cargando traspasos…"
    const val RETRY = "Reintentar"
    const val CONFIRM = "Confirmar"
    const val NOT_TRANSFER = "No es traspaso"
    const val UNDO = MovimientosMessages.UNDO
    const val CONFIRMED_NOTICE = "Traspaso confirmado"
    const val DISCARDED_NOTICE = "No volveremos a sugerir este par."

    const val LOAD_FAILED_CONNECTION = "Problema de conexión. Revisa tu conexión e inténtalo de nuevo."
    const val LOAD_FAILED = "No pudimos cargar los traspasos. Inténtalo de nuevo en unos segundos."

    const val ALREADY_CONFIRMED = "Uno de estos movimientos ya está en otro traspaso."
    const val MOVEMENT_GONE = "Ese movimiento ya no existe."
    const val NO_LONGER_VALID = "Estos movimientos ya no forman un traspaso."
    const val SAVE_FAILED_CONNECTION = "No pudimos guardar el cambio. Revisa tu conexión e inténtalo de nuevo."
    const val SAVE_FAILED = "No pudimos guardar el cambio. Inténtalo de nuevo."

    fun loadFailure(failure: TraspasosViewModel.Failure): String = when (failure) {
        TraspasosViewModel.Failure.Connection -> LOAD_FAILED_CONNECTION
        TraspasosViewModel.Failure.Server -> LOAD_FAILED
    }

    /** «Sale de Banco de Chile». */
    fun leavesFrom(pair: TraspasoSugerido): String = "Sale de ${pair.cargo.origen}"

    /** «Llega a BCI». */
    fun arrivesAt(pair: TraspasoSugerido): String = "Llega a ${pair.abono.origen}"

    /** «TRASPASO A CUENTA 2 · 3 sep». */
    fun detail(side: TraspasoMovimiento): String = "${side.descripcion} · ${Format.shortDate(side.fecha)}"

    /** What TalkBack reads for a card: the amount, then both sides. */
    fun cardLabel(pair: TraspasoSugerido): String =
        "Traspaso posible de ${Format.money(pair.cargo.monto)}. ${leavesFrom(pair)}: ${side(pair.cargo)}. ${arrivesAt(pair)}: ${side(pair.abono)}."

    private fun side(side: TraspasoMovimiento) = "${side.descripcion}, ${Format.shortDate(side.fecha)}"

    /** The entry from Movimientos and Subir cartola: «Revisar 1 traspaso posible», «Revisar 3 traspasos posibles». */
    fun entry(count: Int): String = if (count == 1) "Revisar 1 traspaso posible" else "Revisar $count traspasos posibles"
}
