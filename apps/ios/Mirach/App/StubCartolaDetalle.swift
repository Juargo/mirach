import Foundation

/// UI-test stub of `GET /api/ingestas/{id}`: the import the stub list holds, with a few movements
/// for a processed one and none for a failed one.
extension StubMirachAPI {
    func cartolaDetalle(id: String) async throws -> CartolaDetalle {
        guard let cartola = cartolas.all.first(where: { $0.id == id }) else { throw CartolaDetalleError.notFound }
        guard cartola.estado == .procesada else {
            return CartolaDetalle(
                cartola: cartola,
                resumen: ResumenCartola(desde: nil, hasta: nil, totalCargos: 0, totalAbonos: 0),
                movimientos: []
            )
        }
        let day = cartola.fecha
        return CartolaDetalle(
            cartola: cartola,
            resumen: ResumenCartola(desde: day, hasta: day, totalCargos: 118_500, totalAbonos: 1_650_000),
            movimientos: [
                MovimientoCartola(
                    id: "\(id)-1", fecha: day, descripcion: "RESTAURANT LA PUNTA", monto: 118_500,
                    esIngreso: false, categoria: "Restaurantes"
                ),
                MovimientoCartola(
                    id: "\(id)-2", fecha: day, descripcion: "SUELDO EMPRESA", monto: 1_650_000,
                    esIngreso: true, categoria: nil
                ),
            ]
        )
    }
}
