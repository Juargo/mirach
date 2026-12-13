package app.mirachbudget.android.core.networking

import app.mirachbudget.android.core.api.generated.models.IngresosMesResponse

/** Wire shape of `GET /api/ingresos/mes`. Money that is not whole pesos or a malformed date throws `SerializationException`. */
internal object IngresosMapper {
    fun map(wire: IngresosMesResponse, periodo: Periodo) = IngresosMes(
        periodo = periodo,
        total = money(wire.total),
        conteo = wire.conteo,
        transacciones = wire.transacciones.map {
            Ingreso(
                id = it.id,
                fecha = IngestaMapper.instant(it.fecha),
                descripcion = it.descripcion,
                origen = it.origen,
                monto = money(it.monto),
                ignorado = it.ignorado,
                sobregiro = it.sobregiro,
                traspaso = it.traspaso,
            )
        },
    )

    private fun money(text: String): Long = Money.pesos(text) ?: throw IngestaMapper.malformed("amount $text")
}
