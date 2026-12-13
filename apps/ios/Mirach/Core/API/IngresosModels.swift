import Foundation

/// App-owned models of "Ingresos del mes" (`GET /api/ingresos/mes`). Screens use these, never
/// the generated types.

struct IngresosMes: Equatable, Sendable {
    /// The response does not carry its month: it is the one the app asked for.
    let periodo: Periodo
    /// Sum of the incomes, whole pesos.
    let total: Int
    let conteo: Int
    /// All of the month, in the order the API sends them (oldest first); never paged.
    let transacciones: [Ingreso]
}

struct Ingreso: Equatable, Sendable, Identifiable {
    let id: String
    let fecha: Date
    let descripcion: String
    /// The bank name as the API sends it, or «Manual».
    let origen: String
    /// Whole pesos, as the API sends it.
    let monto: Int
    /// MOV-04: listed, but counted in no total.
    var ignorado: Bool = false
    /// Rule 15: an automatic credit from the overdraft line. Listed with its mark, counted in no total.
    var sobregiro: Bool = false
    /// Rule 4: one side of a confirmed own-account transfer. Listed with its mark, counted in no total.
    var traspaso: Bool = false

    /// Ignored, an overdraft credit or a transfer: shown muted, because it counts in no total.
    var outsideTotals: Bool { ignorado || sobregiro || traspaso }
}
