import Foundation

/// What the plans screen shows (PLA-03, PLA-05, PLA-10): neutral Spanish, "tú".
struct PlanesContenido: Equatable {
    struct Oferta: Equatable, Identifiable {
        var producto: ProductoPlus
        var titulo: String
        var detalle: String
        /// The words of its button, with the price.
        var accion: String

        var id: ProductoPlus { producto }
    }

    var estado: PlanEstado
    /// What the person can buy now, in display order. Empty when there is nothing to offer.
    var ofertas: [Oferta]
    /// Why there are no offers, or what else the person should know. `nil` when nothing to add.
    var nota: String?
}

extension PlanesContenido {
    static let title = "Planes"
    static let beneficiosTitle = "Con Mirach Plus"
    /// S1, in the user's words.
    static let beneficios = [
        "Los 4 bancos a la vez",
        "Historial de meses",
        "Perfiles propios",
        "Categorías y patrones propios",
    ]
    static let restaurar = "Restaurar compras"
    static let renovacion = "Las suscripciones se renuevan solas hasta que las canceles en Ajustes de tu iPhone, en Suscripciones."
    /// The store requires both links next to a subscription offer.
    static let terminosTitle = "Términos"
    static let terminosURL = URL(string: "https://mirachbudget.app/terminos")!
    static let privacidadTitle = "Privacidad"
    static let privacidadURL = URL(string: "https://mirachbudget.app/privacidad")!
    static let cargaFallida = "No pudimos cargar los planes. Revisa tu conexión e inténtalo de nuevo."

    static let preciosNoDisponibles = "No pudimos cargar los precios. Inténtalo de nuevo más tarde."
    static let lanzamiento = "Plus es gratis durante el lanzamiento. Con el plan Fundador lo conservas de por vida."
    static let lanzamientoSinFundador = "Plus es gratis durante el lanzamiento. No necesitas comprar nada."

    /// `ofertas` is what the store returned; `nil` means the store could not be reached.
    init(plan: PlanCuenta, ofertas: [OfertaPlus]?, timeZone: TimeZone = .current) {
        let estado = PlanEstado(plan, timeZone: timeZone)
        let wanted = Self.productos(for: plan)
        guard !wanted.isEmpty else {
            let nota = plan.origen == .lanzamiento ? Self.lanzamientoSinFundador : nil
            self.init(estado: estado, ofertas: [], nota: nota)
            return
        }
        guard let ofertas else {
            self.init(estado: estado, ofertas: [], nota: Self.preciosNoDisponibles)
            return
        }
        let visibles = wanted.compactMap { producto in
            ofertas.first { $0.producto == producto }.map { Self.oferta($0, plan: plan) }
        }
        let nota: String? = if visibles.isEmpty {
            Self.preciosNoDisponibles
        } else if plan.origen == .lanzamiento {
            Self.lanzamiento
        } else {
            nil
        }
        self.init(estado: estado, ofertas: visibles, nota: nota)
    }

    /// What this account may buy, in display order. The API decides the plan; this only reads it.
    static func productos(for plan: PlanCuenta) -> [ProductoPlus] {
        // PLA-10: the app stops offering the Fundador purchase when the API reports no seats.
        let fundador: [ProductoPlus] = (plan.fundador?.cuposDisponibles ?? 0) > 0 ? [.fundador] : []
        switch plan.origen {
        case .fundador?, .testerVitalicio?:
            // Plus for life already: nothing to sell.
            return []
        case .suscripcion?:
            // A second purchase on top of a subscription would charge twice.
            return []
        case .lanzamiento?:
            // Plus is free for everyone: a subscription would charge for nothing.
            return fundador
        case .prueba?, nil:
            return [.anual, .mensual] + fundador
        }
    }

    private static func oferta(_ oferta: OfertaPlus, plan: PlanCuenta) -> Oferta {
        switch oferta.producto {
        case .mensual:
            Oferta(
                producto: .mensual, titulo: "Mensual", detalle: "\(oferta.precio) al mes.",
                accion: "Suscribirme por \(oferta.precio) al mes"
            )
        case .anual:
            Oferta(
                producto: .anual, titulo: "Anual", detalle: "\(oferta.precio) al año.",
                accion: "Suscribirme por \(oferta.precio) al año"
            )
        case .fundador:
            Oferta(
                producto: .fundador, titulo: "Fundador",
                detalle: "Pago único de \(oferta.precio). Plus de por vida. \(cupos(plan.fundador?.cuposDisponibles ?? 0))",
                accion: "Comprar por \(oferta.precio)"
            )
        }
    }

    private static func cupos(_ disponibles: Int) -> String {
        disponibles == 1 ? "Queda 1 cupo." : "Quedan \(disponibles) cupos."
    }
}

/// What the plans screen says after a purchase or a restore.
enum PlanesAviso: Equatable {
    case compraLista
    /// The store charged but the API has not confirmed Plus yet.
    case compraEnProceso
    case compraPendiente
    case compraFallida
    case restauracionLista
    case restauracionEnProceso
    case sinComprasQueRestaurar
    case restauracionFallida

    var texto: String {
        switch self {
        case .compraLista: "Listo. Ya tienes Mirach Plus."
        case .compraEnProceso: "Recibimos tu compra. Plus puede tardar unos minutos en activarse."
        case .compraPendiente: "Tu compra quedó pendiente de aprobación. Plus se activará cuando se apruebe."
        case .compraFallida: "No pudimos completar la compra. Inténtalo de nuevo."
        case .restauracionLista: "Restauramos tus compras."
        case .restauracionEnProceso: "Encontramos tus compras. Plus puede tardar unos minutos en activarse."
        case .sinComprasQueRestaurar: "No encontramos compras para restaurar."
        case .restauracionFallida: "No pudimos restaurar tus compras. Inténtalo de nuevo."
        }
    }

    /// `true` for the ones that report a problem.
    var esError: Bool {
        switch self {
        case .compraFallida, .restauracionFallida: true
        default: false
        }
    }
}
