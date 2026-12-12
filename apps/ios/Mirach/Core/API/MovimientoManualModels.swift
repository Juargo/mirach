import Foundation

/// A movement the person types by hand (MOV-02), as `POST /api/movimientos` takes it.
struct MovimientoManualNuevo: Equatable, Sendable {
    enum Clase: Equatable, Sendable {
        /// Sent with no `bucket` or `categoriaId` (the server refuses them on an income).
        case ingreso
        /// `bucket` is the bucket of the category, as the catalog says.
        case gasto(bucket: Bucket, categoriaId: String)
    }

    let clase: Clase
    /// `YYYY-MM-DD`, the person's calendar day.
    let fecha: String
    let descripcion: String
    /// Whole pesos, always positive; it travels as an integer string, never a JSON number.
    let monto: Int
}

/// 400 of `POST /api/movimientos`. `code` says which field to mark; the screen decides, the app
/// never reads `message` to find out.
enum MovimientoManualError: Error, Equatable {
    case rejected(code: String, message: String)
}

/// What the API puts in `origen` for a movement typed by hand (MOV-02). Only those can be deleted (MOV-09).
enum OrigenManual {
    static let name = "Manual"
}

extension MovimientoBucket {
    var esManual: Bool { origen == OrigenManual.name }
}

extension Ingreso {
    var esManual: Bool { origen == OrigenManual.name }
}
