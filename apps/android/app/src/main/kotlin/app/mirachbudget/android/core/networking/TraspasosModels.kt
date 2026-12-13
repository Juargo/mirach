package app.mirachbudget.android.core.networking

import java.time.Instant

/** One side of a suggested own-account transfer: the charge that left an account or the credit that arrived in another. */
data class TraspasoMovimiento(
    val id: String,
    val fecha: Instant,
    val descripcion: String,
    /** Whole pesos, as the API sent it (positive). */
    val monto: Long,
    /** The bank name as the API sends it, or «Manual». */
    val origen: String,
)

/** A charge and a credit the API thinks are one transfer between the user's own accounts (rule 4). */
data class TraspasoSugerido(val cargo: TraspasoMovimiento, val abono: TraspasoMovimiento) {
    /** A stable key for lists and for telling which pair is being saved. */
    val key: String get() = "${cargo.id}|${abono.id}"
}

/** `GET /api/traspasos/sugeridos`: the month the API resolved and its suggestions. */
data class TraspasosSugeridos(val periodo: Periodo, val sugerencias: List<TraspasoSugerido>)

/** Why confirming, discarding or undoing a transfer was refused. 401 goes through the session relay. */
sealed class TraspasoException(message: String) : Exception(message) {
    /** 409: a movement of the pair already belongs to a confirmed transfer. */
    class AlreadyConfirmed : TraspasoException("TRASPASO_YA_CONFIRMADO")

    /** 404: a movement (or the transfer to undo) is not there any more. */
    class NotFound : TraspasoException("NO_ENCONTRADO")

    /** 400: the pair no longer meets the criteria. Nothing was saved. */
    class NoLongerValid : TraspasoException("TRASPASO_INVALIDO")
}
