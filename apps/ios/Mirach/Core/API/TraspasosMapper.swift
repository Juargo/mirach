import Foundation

/// Wire shape of `GET /api/traspasos/sugeridos` to the app's models. Anything the app cannot
/// trust (bad period, non-integer money, a malformed date) throws `DecodingError` instead of
/// showing a wrong figure.
enum TraspasosMapper {
    typealias Wire = Components.Schemas.TraspasosSugeridosResponse

    static func map(_ wire: Wire) throws -> TraspasosSugeridos {
        guard let periodo = Periodo(wire.periodo) else { throw IngestaMapper.malformed("periodo \(wire.periodo)") }
        return TraspasosSugeridos(
            periodo: periodo,
            sugerencias: try wire.sugerencias.map { item in
                TraspasoSugerido(
                    cargo: try side(
                        id: item.cargo.id, fecha: item.cargo.fecha, descripcion: item.cargo.descripcion,
                        origen: item.cargo.origen, monto: item.cargo.monto
                    ),
                    abono: try side(
                        id: item.abono.id, fecha: item.abono.fecha, descripcion: item.abono.descripcion,
                        origen: item.abono.origen, monto: item.abono.monto
                    )
                )
            }
        )
    }

    private static func side(
        id: String, fecha: String, descripcion: String, origen: String, monto: String
    ) throws -> LadoTraspaso {
        let pesos: Int
        do { pesos = try Money.pesos(monto) } catch { throw IngestaMapper.malformed("amount \(monto)") }
        return LadoTraspaso(
            id: id, fecha: try IngestaMapper.date(fecha), descripcion: descripcion, origen: origen, monto: pesos
        )
    }
}
