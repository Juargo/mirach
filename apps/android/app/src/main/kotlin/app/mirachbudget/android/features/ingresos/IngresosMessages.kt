package app.mirachbudget.android.features.ingresos

import app.mirachbudget.android.core.formatting.Format
import app.mirachbudget.android.core.networking.Ingreso
import app.mirachbudget.android.core.networking.IngresosMes
import app.mirachbudget.android.core.networking.Periodo
import app.mirachbudget.android.features.detallebucket.DetalleBucketMessages
import app.mirachbudget.android.features.movimientos.MovimientosMessages

/**
 * The words of "Ingresos del mes", verbatim from iOS (`IngresosView`, `IngresosViewModel` and
 * `IngresosPresentation`): counts, notices and what TalkBack reads, with the same sign logic as the
 * figures on screen (see [Format]). Texts shared with the bucket detail come from there.
 */
object IngresosMessages {
    const val TITLE = "Ingresos"
    const val LOADING = "Cargando ingresos…"
    const val RETRY = "Reintentar"
    const val CANCEL = "Cancelar"
    const val UNDO = MovimientosMessages.UNDO

    /** The header's label and what TalkBack opens on the Resumen's income line. */
    const val INCOME = "Ingreso"
    const val OPEN_HINT = "Ver los ingresos"

    const val LOAD_FAILED_CONNECTION = "Problema de conexión. Revisa tu conexión e inténtalo de nuevo."
    const val LOAD_FAILED = "No pudimos cargar los ingresos. Inténtalo de nuevo en unos segundos."
    const val REFRESH_FAILED = "No se pudo actualizar la lista."
    const val EMPTY_BODY = "No hay ingresos registrados para este período."

    const val MOVEMENT_GONE = DetalleBucketMessages.MOVEMENT_GONE

    /** The dialog's action to delete a movement typed by hand, and its confirmation (MOV-10). */
    const val DELETE = DetalleBucketMessages.DELETE
    const val DELETE_TITLE = DetalleBucketMessages.DELETE_TITLE
    const val DELETE_MESSAGE = DetalleBucketMessages.DELETE_MESSAGE
    const val DELETE_CONFIRM = DetalleBucketMessages.DELETE_CONFIRM
    const val DELETED_NOTICE = DetalleBucketMessages.DELETED_NOTICE

    // --- overdraft credits (rule 15)

    /** The visible mark on an overdraft credit (color never goes alone). */
    const val OVERDRAFT_MARK = "Sobregiro"

    /** What TalkBack adds to an overdraft row. */
    const val OVERDRAFT_SPOKEN = "sobregiro, no cuenta en los totales"

    fun count(count: Int): String = if (count == 1) "1 movimiento" else "$count movimientos"

    fun empty(periodo: Periodo): String = "Sin ingresos en ${Format.month(periodo)}"

    /** «Ignorar movimiento», or «Volver a contarlo» when the income is already ignored. */
    fun ignoreAction(ingreso: Ingreso): String = if (ingreso.ignorado) DetalleBucketMessages.COUNT_AGAIN else DetalleBucketMessages.IGNORE

    fun ignoredNotice(ignorado: Boolean): String = DetalleBucketMessages.ignoredNotice(ignorado)

    fun ignoreFailed(connection: Boolean): String =
        if (connection) DetalleBucketMessages.IGNORE_FAILED_CONNECTION else DetalleBucketMessages.IGNORE_FAILED

    fun undoFailed(connection: Boolean): String =
        if (connection) MovimientosMessages.UNDO_FAILED_CONNECTION else MovimientosMessages.UNDO_FAILED

    fun deleteFailed(connection: Boolean): String =
        if (connection) DetalleBucketMessages.DELETE_FAILED_CONNECTION else DetalleBucketMessages.DELETE_FAILED

    /** «5 sep · Banco de Chile». */
    fun rowSubtitle(ingreso: Ingreso): String = "${Format.shortDate(ingreso.fecha)} · ${ingreso.origen}"

    fun headerLabel(mes: IngresosMes): String = "$INCOME. ${Format.spokenIncome(mes.total)}. ${count(mes.conteo)}"

    fun rowLabel(ingreso: Ingreso): String {
        val base = "${ingreso.descripcion}. ${Format.spokenIncome(ingreso.monto)}. ${Format.shortDate(ingreso.fecha)}. ${ingreso.origen}"
        return base +
            (if (ingreso.ignorado) ". ${DetalleBucketMessages.IGNORED_SPOKEN}" else "") +
            (if (ingreso.sobregiro) ". $OVERDRAFT_SPOKEN" else "") +
            (if (ingreso.traspaso) ". ${DetalleBucketMessages.TRANSFER_SPOKEN}" else "")
    }
}
