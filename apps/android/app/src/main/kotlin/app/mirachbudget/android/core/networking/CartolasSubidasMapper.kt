package app.mirachbudget.android.core.networking

import app.mirachbudget.android.core.api.generated.models.IngestaDetalleResponse
import app.mirachbudget.android.core.api.generated.models.IngestaDetalleResponseIngesta
import app.mirachbudget.android.core.api.generated.models.IngestasListResponse
import java.time.Instant
import java.time.format.DateTimeParseException
import kotlinx.serialization.SerializationException

/**
 * Wire shape of `GET /api/ingestas` to the app's models, in the server's order. A malformed date
 * throws [SerializationException] instead of showing a wrong one.
 */
internal object CartolasSubidasMapper {
    fun map(wire: IngestasListResponse): List<CartolaSubida> = wire.ingestas.map(::cartola)

    /** Money is exact: a fraction or a malformed amount throws instead of rounding. */
    fun detalle(wire: IngestaDetalleResponse) = CartolaDetalle(
        cartola = cartola(wire.ingesta),
        desde = wire.resumen.desde?.let(::instant),
        hasta = wire.resumen.hasta?.let(::instant),
        totalCargos = money(wire.resumen.totalCargos),
        totalAbonos = money(wire.resumen.totalAbonos),
        movimientos = wire.transacciones.map {
            MovimientoCartola(
                id = it.id,
                fecha = instant(it.fecha),
                descripcion = it.descripcion,
                cargo = money(it.cargo),
                abono = money(it.abono),
                categoria = it.categoria?.nombre,
                ignorado = it.ignorado,
                sobregiro = it.sobregiro,
                traspaso = it.traspaso,
            )
        },
    )

    private fun cartola(item: IngestaDetalleResponseIngesta) = CartolaSubida(
        id = item.id,
        banco = item.banco,
        nombreArchivo = item.nombreArchivo,
        estado = if (item.estado == IngestaDetalleResponseIngesta.Estado.PROCESADA) {
            CartolaSubida.Estado.Procesada
        } else {
            CartolaSubida.Estado.Fallida
        },
        motivoFallo = item.motivoFallo,
        fecha = instant(item.fecha),
        totalTransacciones = item.totalTransacciones,
    )

    private fun money(text: String): Long = Money.pesos(text) ?: throw SerializationException("Unexpected amount $text")

    /** ISO 8601 UTC, with or without fractional seconds. */
    private fun instant(text: String): Instant = try {
        Instant.parse(text)
    } catch (e: DateTimeParseException) {
        throw SerializationException("Unexpected date $text", e)
    }
}
