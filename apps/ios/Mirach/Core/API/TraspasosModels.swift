import Foundation

/// App-owned models of the own-account transfers (rule 4): the suggestions of a month and what
/// confirming, undoing or discarding one can answer. Screens use these, never the generated types.

/// One side of a suggested transfer: the charge that left an account or the credit that arrived.
struct LadoTraspaso: Equatable, Sendable {
    let id: String
    let fecha: Date
    let descripcion: String
    /// The bank name as the API sends it, or «Manual».
    let origen: String
    /// Whole pesos, exactly as the API sends it (never rounded, never a `Double`).
    let monto: Int
}

/// A charge and a credit that look like one transfer between the person's own accounts.
struct TraspasoSugerido: Equatable, Sendable, Identifiable {
    let cargo: LadoTraspaso
    let abono: LadoTraspaso

    /// A movement is in at most one suggestion, so the pair of ids is stable and unique.
    var id: String { "\(cargo.id)|\(abono.id)" }
}

struct TraspasosSugeridos: Equatable, Sendable {
    /// The month the API answered for (the latest one when none was asked for).
    let periodo: Periodo
    let sugerencias: [TraspasoSugerido]
}

/// What confirming, undoing or discarding a transfer can answer besides success. 401 is not here:
/// it goes through the single session-expiry relay (`APIError.sessionExpired`).
enum TraspasoError: Error, Equatable {
    /// 400: the pair no longer meets the criteria of a transfer.
    case criteriaNotMet
    /// 404: a movement (or the transfer) does not exist any more.
    case movementNotFound
    /// 409: a movement of the pair is already in another transfer.
    case alreadyInTransfer
}
