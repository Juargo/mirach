package app.mirachbudget.android.core.networking

import app.mirachbudget.android.core.api.generated.models.TraspasosSugeridosResponse
import app.mirachbudget.android.core.api.generated.models.TraspasosSugeridosResponseSugerenciasInnerAbono as AbonoWire
import app.mirachbudget.android.core.api.generated.models.TraspasosSugeridosResponseSugerenciasInnerCargo as CargoWire

/** Wire shape of `GET /api/traspasos/sugeridos`. Money that is not whole pesos, a bad date or a bad month throws `SerializationException`. */
internal object TraspasosMapper {
    fun map(wire: TraspasosSugeridosResponse) = TraspasosSugeridos(
        periodo = Periodo.parse(wire.periodo) ?: throw IngestaMapper.malformed("periodo ${wire.periodo}"),
        sugerencias = wire.sugerencias.map {
            TraspasoSugerido(
                cargo = side(it.cargo.id, it.cargo.fecha, it.cargo.descripcion, it.cargo.monto, it.cargo.origen),
                abono = side(it.abono.id, it.abono.fecha, it.abono.descripcion, it.abono.monto, it.abono.origen),
            )
        },
    )

    private fun side(id: String, fecha: String, descripcion: String, monto: String, origen: String) = TraspasoMovimiento(
        id = id,
        fecha = IngestaMapper.instant(fecha),
        descripcion = descripcion,
        monto = Money.pesos(monto) ?: throw IngestaMapper.malformed("amount $monto"),
        origen = origen,
    )
}
