import Foundation

/// What "Perfil" says about the plan (PLA-04, PLA-09): neutral Spanish, "tú".
struct PlanEstado: Equatable {
    var titulo: String
    /// `nil` when there is nothing to add to the title.
    var detalle: String?
}

extension PlanEstado {
    static let sectionTitle = "Plan"

    init(_ plan: PlanCuenta, timeZone: TimeZone = .current) {
        guard plan.esPlus else {
            // PLA-09: after the trial the app explains the move to the free plan; nothing is deleted.
            let trialEnded = plan.prueba?.vigente == false
            self.init(
                titulo: "Plan gratis",
                detalle: trialEnded ? "Tu prueba Plus terminó. Tus datos siguen guardados." : nil
            )
            return
        }
        self.init(titulo: "Mirach Plus", detalle: Self.detalle(plan, timeZone: timeZone))
    }

    /// PLA-09: the home screen notice, only inside the notice period the API computes.
    static func avisoFinDePrueba(_ plan: PlanCuenta) -> String? {
        guard let dias = plan.prueba?.avisoDiasRestantes else { return nil }
        return "Tu prueba Plus termina en \(dias) \(dias == 1 ? "día" : "días")"
    }

    private static func detalle(_ plan: PlanCuenta, timeZone: TimeZone) -> String? {
        let fecha = plan.venceEn.map { Format.dayMonthYear($0, timeZone: timeZone) }
        switch plan.origen {
        case .lanzamiento?:
            return "Plus gratis durante el lanzamiento."
        case .fundador?, .testerVitalicio?:
            return "Plus de por vida."
        case .prueba?:
            return fecha.map { "Prueba gratis hasta el \($0)." }
        case .suscripcion?:
            guard let fecha else { return nil }
            guard plan.renueva else { return "Termina el \(fecha) y no se renovará." }
            // PLA-04: a subscription is cancelled in the store that bills it.
            switch plan.tienda {
            case .appStore?: return "Se renueva el \(fecha). Puedes cancelar en Ajustes de tu iPhone, en Suscripciones."
            case .playStore?: return "Se renueva el \(fecha). Puedes cancelar en Google Play, en Suscripciones."
            case nil: return "Se renueva el \(fecha)."
            }
        case nil:
            return nil
        }
    }
}
