import Foundation

/// App-owned models of the budget profile (`/api/perfil/presupuesto`). Screens use these, never
/// the generated types.

/// The profiles a person can pick. The raw value is the id the API uses.
enum PerfilPredefinido: String, CaseIterable, Sendable {
    case p50_30_20 = "50_30_20"
    case p65_20_15 = "65_20_15"
    case p80_10_10 = "80_10_10"
    case p90_5_5 = "90_5_5"
}

/// What the API has stored. `personalizado` can only be read: v1.0 does not edit it.
enum PerfilPresupuesto: Equatable, Sendable {
    case predefinido(PerfilPredefinido)
    case personalizado
}

/// Targets in basis points (5000 = 50%). They only travel back to the API when the stored
/// profile is `personalizado`, which a save of another field must keep as it is.
struct MetasPresupuesto: Equatable, Sendable {
    let necesidades: Int
    let deseos: Int
    let ahorro: Int
}

/// The whole budget the API has stored: the profile with its targets, the day the month starts
/// (1 to 28) and the declared income in whole pesos (`nil` when never declared). Screens 48 and
/// 51 change one field and send the rest as it was, because the contract requires `perfil`.
struct PresupuestoActual: Equatable, Sendable {
    let perfil: PerfilPresupuesto
    let metas: MetasPresupuesto
    let diaCorte: Int
    let ingresoDeclarado: Int?
}
