import Foundation

/// App-owned models of "Cartolas subidas" (`GET /api/ingestas`). Screens use these, never the
/// generated types.

struct CartolaSubida: Equatable, Hashable, Sendable, Identifiable {
    enum Estado: Equatable, Sendable { case procesada, fallida }

    let id: String
    /// `nil` when a failed import never resolved the bank.
    let banco: String?
    let nombreArchivo: String
    let estado: Estado
    /// The server's reason; only a failed import has one.
    let motivoFallo: String?
    /// The day of the import, read in UTC like every date the API sends.
    let fecha: Date
    let totalTransacciones: Int
}

/// What `DELETE /api/ingestas/{id}` answers that the screen treats differently from a failure.
enum EliminarCartolaError: Error, Equatable {
    /// 404: it does not exist or is not the user's (the API does not say which).
    case notFound
}

/// `GET /api/ingestas/{id}`: one import with what it brought in.
struct CartolaDetalle: Equatable, Sendable {
    let cartola: CartolaSubida
    let resumen: ResumenCartola
    /// Empty for a failed import.
    let movimientos: [MovimientoCartola]
}

struct ResumenCartola: Equatable, Sendable {
    /// Earliest and latest movement; `nil` when the import brought none.
    let desde: Date?
    let hasta: Date?
    /// Whole pesos, exact: every cargo and every abono the import brought in, marks included.
    let totalCargos: Int
    let totalAbonos: Int
}

struct MovimientoCartola: Equatable, Sendable, Identifiable {
    let id: String
    let fecha: Date
    let descripcion: String
    /// Whole pesos, always positive: `esIngreso` says which side it is.
    let monto: Int
    /// An abono (income); otherwise a cargo (expense).
    let esIngreso: Bool
    /// `nil` when it has none.
    let categoria: String?
    var ignorado: Bool = false
    var sobregiro: Bool = false
    var traspaso: Bool = false

    /// Ignored, an overdraft credit or a transfer: shown muted, because it counts in no total.
    var outsideTotals: Bool { ignorado || sobregiro || traspaso }
}

/// What `GET /api/ingestas/{id}` answers that the screen treats differently from a failure.
enum CartolaDetalleError: Error, Equatable {
    /// 404: it does not exist or is not the user's (the API does not say which).
    case notFound
}
