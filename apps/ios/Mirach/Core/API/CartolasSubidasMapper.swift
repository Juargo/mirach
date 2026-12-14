import Foundation

/// Wire shape of `GET /api/ingestas` and `GET /api/ingestas/{id}` to the app's models. A malformed
/// date or amount throws `DecodingError` instead of showing a wrong one.
enum CartolasSubidasMapper {
    typealias Wire = Components.Schemas.IngestasListResponse
    typealias DetalleWire = Components.Schemas.IngestaDetalleResponse

    static func map(_ wire: Wire) throws -> [CartolaSubida] {
        try wire.ingestas.map { item in
            try cartola(
                id: item.id, banco: item.banco, nombreArchivo: item.nombreArchivo, procesada: item.estado == .PROCESADA,
                motivoFallo: item.motivoFallo, fecha: item.fecha, total: item.totalTransacciones
            )
        }
    }

    static func mapDetalle(_ wire: DetalleWire) throws -> CartolaDetalle {
        let item = wire.ingesta
        return CartolaDetalle(
            cartola: try cartola(
                id: item.id, banco: item.banco, nombreArchivo: item.nombreArchivo, procesada: item.estado == .PROCESADA,
                motivoFallo: item.motivoFallo, fecha: item.fecha, total: item.totalTransacciones
            ),
            resumen: ResumenCartola(
                desde: try wire.resumen.desde.map(IngestaMapper.date),
                hasta: try wire.resumen.hasta.map(IngestaMapper.date),
                totalCargos: try money(wire.resumen.totalCargos),
                totalAbonos: try money(wire.resumen.totalAbonos)
            ),
            movimientos: try wire.transacciones.map { item in
                let abono = try money(item.abono)
                let cargo = try money(item.cargo)
                // The API's own income rule: an abono with no cargo.
                let esIngreso = abono > 0 && cargo == 0
                return MovimientoCartola(
                    id: item.id,
                    fecha: try IngestaMapper.date(item.fecha),
                    descripcion: item.descripcion,
                    monto: esIngreso ? abono : cargo,
                    esIngreso: esIngreso,
                    categoria: item.categoria?.nombre,
                    ignorado: item.ignorado,
                    sobregiro: item.sobregiro,
                    traspaso: item.traspaso
                )
            }
        )
    }

    private static func cartola(
        id: String, banco: String?, nombreArchivo: String, procesada: Bool, motivoFallo: String?, fecha: String, total: Int
    ) throws -> CartolaSubida {
        CartolaSubida(
            id: id,
            banco: banco,
            nombreArchivo: nombreArchivo,
            estado: procesada ? .procesada : .fallida,
            motivoFallo: motivoFallo,
            fecha: try IngestaMapper.date(fecha),
            totalTransacciones: total
        )
    }

    private static func money(_ text: String) throws -> Int {
        do { return try Money.pesos(text) } catch { throw IngestaMapper.malformed("amount \(text)") }
    }
}
