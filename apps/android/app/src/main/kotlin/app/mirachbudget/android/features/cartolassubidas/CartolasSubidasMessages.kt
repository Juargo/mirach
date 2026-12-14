package app.mirachbudget.android.features.cartolassubidas

import app.mirachbudget.android.core.formatting.Format
import app.mirachbudget.android.core.networking.CartolaDetalle
import app.mirachbudget.android.core.networking.CartolaSubida
import app.mirachbudget.android.core.networking.MovimientoCartola
import app.mirachbudget.android.features.detallebucket.DetalleBucketMessages
import app.mirachbudget.android.features.ingresos.IngresosMessages

/**
 * The words of "Cartolas subidas", verbatim from iOS (`CartolasSubidasView` and
 * `CartolasPresentation`): what a row says, the confirmation before deleting and what TalkBack
 * reads. The status is always a word, never only a colour.
 */
object CartolasSubidasMessages {
    const val TITLE = "Cartolas subidas"
    const val LOADING = "Cargando cartolas…"
    const val RETRY = "Reintentar"
    const val EMPTY = "No hay cartolas cargadas. Sube una cartola para poder gestionarla aquí."
    const val UPLOAD = "Subir cartola"
    const val DELETE_TITLE = "¿Eliminar esta cartola?"
    const val DELETE = "Eliminar"
    const val CANCEL = "Cancelar"
    const val DELETING = "Eliminando…"
    const val REFRESH_FAILED = "No se pudo actualizar la lista."

    const val DETAIL_TITLE = "Detalle de la cartola"
    const val DETAIL_LOADING = "Cargando la cartola…"
    const val DELETE_CARTOLA = "Eliminar cartola"
    const val GONE = "Esta cartola ya no existe."
    const val FAILED_NOTICE = "Esta cartola no se pudo procesar."
    const val PERIOD = "Período"
    const val MOVEMENTS = "Movimientos"
    const val CARGOS = "Cargos"
    const val ABONOS = "Abonos"
    const val NO_CATEGORY = "Sin categoría"

    /** What the list's row says to TalkBack about tapping it. */
    const val OPEN_DETAIL = "Ver detalle"

    fun loadFailure(failure: CartolasSubidasViewModel.Failure): String = when (failure) {
        CartolasSubidasViewModel.Failure.Connection -> "Problema de conexión. Revisa tu conexión e inténtalo de nuevo."
        CartolasSubidasViewModel.Failure.Server -> "No pudimos cargar las cartolas. Inténtalo de nuevo en unos segundos."
    }

    fun banco(cartola: CartolaSubida): String = cartola.banco ?: "Banco no identificado"

    fun estado(cartola: CartolaSubida): String = if (cartola.estado == CartolaSubida.Estado.Procesada) "Procesada" else "Fallida"

    /** A failed import has no movements: nothing to count. */
    fun movimientos(cartola: CartolaSubida): String? =
        if (cartola.estado == CartolaSubida.Estado.Procesada) count(cartola.totalTransacciones) else null

    /** The server's reason, when it sent one worth showing. */
    fun motivo(cartola: CartolaSubida): String? =
        cartola.motivoFallo?.takeIf { cartola.estado == CartolaSubida.Estado.Fallida && it.isNotEmpty() }

    /** The consequence, named before the person confirms (catalog: "Confirmación obligatoria"). */
    fun confirmation(cartola: CartolaSubida): String {
        val origin = "${banco(cartola)} (${Format.shortDate(cartola.fecha)})"
        if (cartola.estado != CartolaSubida.Estado.Procesada) return "Se eliminará esta cartola fallida de $origin."
        val count = cartola.totalTransacciones
        val verb = if (count == 1) "eliminará" else "eliminarán"
        return "Se $verb ${count(count)} de $origin. Esta acción no se puede deshacer."
    }

    fun rowLabel(cartola: CartolaSubida): String {
        val parts = listOfNotNull(banco(cartola), cartola.nombreArchivo, Format.shortDate(cartola.fecha), estado(cartola), movimientos(cartola))
        val label = parts.joinToString(". ")
        return motivo(cartola)?.let { "$label. Motivo: $it" } ?: label
    }

    /** The row's delete button: it names which import, since every row has one. */
    fun deleteLabel(cartola: CartolaSubida): String = "Eliminar cartola de ${banco(cartola)}, ${Format.shortDate(cartola.fecha)}"

    fun dateAndCount(cartola: CartolaSubida): String {
        val date = Format.shortDate(cartola.fecha)
        return movimientos(cartola)?.let { "$date · $it" } ?: date
    }

    /** `3 oct – 5 oct`, or one date when both ends are the same day; null without movements. */
    fun period(detalle: CartolaDetalle): String? {
        val from = detalle.desde?.let(Format::shortDate) ?: return null
        val to = detalle.hasta?.let(Format::shortDate) ?: return from
        return if (from == to) from else "$from – $to"
    }

    fun totalCargos(detalle: CartolaDetalle): String = Format.money(detalle.totalCargos)

    fun totalAbonos(detalle: CartolaDetalle): String = Format.money(detalle.totalAbonos)

    /** An abono is an income, a cargo an expense (as the Movimientos screen shows them). */
    fun amount(movement: MovimientoCartola): String =
        if (movement.abono > 0) Format.income(movement.abono) else Format.expense(movement.cargo)

    fun category(movement: MovimientoCartola): String = movement.categoria ?: NO_CATEGORY

    /** The words that stand next to the amount when it counts in no total. */
    fun marks(movement: MovimientoCartola): List<String> = listOfNotNull(
        DetalleBucketMessages.IGNORED_MARK.takeIf { movement.ignorado },
        DetalleBucketMessages.TRANSFER_MARK.takeIf { movement.traspaso },
        IngresosMessages.OVERDRAFT_MARK.takeIf { movement.sobregiro },
    )

    fun movementLabel(movement: MovimientoCartola): String {
        val spoken = if (movement.abono > 0) Format.spokenIncome(movement.abono) else Format.spokenExpense(movement.cargo)
        val marks = listOfNotNull(
            DetalleBucketMessages.IGNORED_SPOKEN.takeIf { movement.ignorado },
            DetalleBucketMessages.TRANSFER_SPOKEN.takeIf { movement.traspaso },
            IngresosMessages.OVERDRAFT_SPOKEN.takeIf { movement.sobregiro },
        )
        return (listOf(movement.descripcion, spoken, Format.shortDate(movement.fecha), category(movement)) + marks).joinToString(". ")
    }

    private fun count(count: Int): String = if (count == 1) "1 movimiento" else "$count movimientos"
}
