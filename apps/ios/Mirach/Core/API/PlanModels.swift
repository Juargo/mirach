import Foundation

/// The plan of the signed-in account, as `GET /api/plan` decides it. The app never computes it.
struct PlanCuenta: Equatable, Sendable {
    /// Where Plus comes from.
    enum Origen: Equatable, Sendable {
        case suscripcion
        case prueba
        case testerVitalicio
        case fundador
        /// Billing is not turned on yet and every account has Plus.
        case lanzamiento
    }

    /// The store that bills the subscription, where the person cancels it.
    enum Tienda: Equatable, Sendable {
        case appStore
        case playStore
    }

    struct Prueba: Equatable, Sendable {
        var venceEn: Date
        /// `false` once the trial ended.
        var vigente: Bool
        /// Days left, only inside the notice period of a trial that is what gives Plus.
        var avisoDiasRestantes: Int?
    }

    struct Fundador: Equatable, Sendable {
        var cuposTotales: Int
        var cuposDisponibles: Int
    }

    /// The banks of a free account (IMP-24, S15): how many it can import from and which count.
    struct Bancos: Equatable, Sendable {
        var maximo: Int
        /// Names, in the order the API gives them.
        var usados: [String]
    }

    var esPlus: Bool
    /// `nil` on the free plan.
    var origen: Origen?
    /// When Plus ends or renews; `nil` on the free plan and when Plus never expires.
    var venceEn: Date?
    /// `true` only when a store subscription will be charged again at `venceEn`.
    var renueva: Bool
    var producto: String?
    var tienda: Tienda?
    /// `nil` while billing is not turned on, and when the account has no trial.
    var prueba: Prueba?
    /// `nil` when the Fundador plan is not on sale.
    var fundador: Fundador?
    /// `nil` with Plus, which has no bank limit.
    var bancos: Bancos? = nil
}
