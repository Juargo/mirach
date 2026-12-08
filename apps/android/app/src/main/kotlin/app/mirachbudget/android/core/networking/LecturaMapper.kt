package app.mirachbudget.android.core.networking

import app.mirachbudget.android.core.api.generated.models.LecturaMesResponse
import java.time.LocalDate
import java.time.format.DateTimeParseException
import kotlinx.serialization.SerializationException

/** Wire shape of `GET /api/resumen/lectura`. A bad periodo, date or non-integer money throws [SerializationException]. */
internal object LecturaMapper {
    fun map(wire: LecturaMesResponse): LecturaMes = LecturaMes(
        periodo = Periodo.parse(wire.periodo) ?: throw SerializationException("Unexpected periodo ${wire.periodo}"),
        datosHasta = wire.datosHasta?.let(::date),
        frase = wire.frase?.texto,
        sinGastar = wire.sinGastar?.let { Money.pesos(it) ?: throw SerializationException("Unexpected amount $it") },
    )

    private fun date(text: String): LocalDate = try {
        LocalDate.parse(text)
    } catch (e: DateTimeParseException) {
        throw SerializationException("Unexpected date $text", e)
    }
}
