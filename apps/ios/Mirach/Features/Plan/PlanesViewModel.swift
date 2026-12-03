import Foundation
import Observation

/// State of the plans screen (PLA-03, PLA-05, PLA-10). The store only sells; whether the account
/// has Plus is always what `GET /api/plan` says, so after a purchase the plan is read again.
@MainActor
@Observable
final class PlanesViewModel {
    enum State: Equatable {
        case loading
        case loaded(PlanesContenido)
        /// The plan could not be read; the screen offers to retry.
        case failed
    }

    private(set) var state: State = .loading
    /// The product being bought, while the store sheet is up or the purchase is being confirmed.
    private(set) var comprando: ProductoPlus?
    private(set) var restaurando = false
    /// The outcome of the last purchase or restore. `nil` when there is nothing to say.
    private(set) var aviso: PlanesAviso?

    /// One purchase or restore at a time: the buttons are disabled meanwhile.
    var ocupado: Bool { comprando != nil || restaurando }

    private let api: any MirachAPI
    private let purchases: any PlusPurchases
    private let userId: String
    private let timeZone: TimeZone
    /// The API learns of a purchase from the store's webhook, which arrives a moment later.
    private let confirmAttempts: Int
    private let confirmDelay: Duration
    private let sleep: @Sendable (Duration) async -> Void
    private let onPlanChanged: @MainActor () -> Void

    private var plan: PlanCuenta?
    /// `nil` when the store could not be reached.
    private var ofertas: [OfertaPlus]?

    init(
        api: any MirachAPI, purchases: any PlusPurchases, userId: String,
        timeZone: TimeZone = .current,
        confirmAttempts: Int = 6, confirmDelay: Duration = .seconds(2),
        sleep: @escaping @Sendable (Duration) async -> Void = { try? await Task.sleep(for: $0) },
        onPlanChanged: @escaping @MainActor () -> Void = {}
    ) {
        self.api = api
        self.purchases = purchases
        self.userId = userId
        self.timeZone = timeZone
        self.confirmAttempts = confirmAttempts
        self.confirmDelay = confirmDelay
        self.sleep = sleep
        self.onPlanChanged = onPlanChanged
    }

    /// First load and "Reintentar".
    func load() async {
        state = .loading
        let plan: PlanCuenta
        do {
            plan = try await api.plan()
        } catch {
            if Self.isReportable(error) { state = .failed }
            return
        }
        self.plan = plan
        // The store is asked only when there is something this account may buy.
        ofertas = PlanesContenido.productos(for: plan).isEmpty ? [] : try? await purchases.ofertas(userId: userId)
        publish()
    }

    func comprar(_ producto: ProductoPlus) async {
        guard !ocupado, plan != nil else { return }
        comprando = producto
        aviso = nil
        defer { comprando = nil }
        switch await purchases.comprar(producto, userId: userId) {
        case .comprada:
            let esperado: PlanCuenta.Origen = producto == .fundador ? .fundador : .suscripcion
            aviso = await confirmar(origenes: [esperado]) ? .compraLista : .compraEnProceso
        case .cancelada:
            break
        case .pendiente:
            aviso = .compraPendiente
        case .fallida:
            aviso = .compraFallida
        }
    }

    /// PLA-05.
    func restaurar() async {
        guard !ocupado, plan != nil else { return }
        restaurando = true
        aviso = nil
        defer { restaurando = false }
        switch await purchases.restaurar(userId: userId) {
        case .restaurada:
            aviso = await confirmar(origenes: [.suscripcion, .fundador]) ? .restauracionLista : .restauracionEnProceso
        case .sinCompras:
            aviso = .sinComprasQueRestaurar
        case .fallida:
            aviso = .restauracionFallida
        }
    }

    /// Reads the plan until it comes from one of `origenes`, or gives up. A failed read counts as
    /// "not yet": the purchase is already made and must not be reported as an error.
    private func confirmar(origenes: [PlanCuenta.Origen]) async -> Bool {
        for attempt in 0..<confirmAttempts {
            if attempt > 0 { await sleep(confirmDelay) }
            guard let fresh = try? await api.plan() else { continue }
            plan = fresh
            publish()
            if let origen = fresh.origen, origenes.contains(origen) {
                onPlanChanged()
                return true
            }
        }
        return false
    }

    private func publish() {
        guard let plan else { return }
        state = .loaded(PlanesContenido(plan: plan, ofertas: ofertas, timeZone: timeZone))
    }

    /// `false` when there is nothing to show: the screen went away, or the session expired and
    /// the root view is already switching to sign-in.
    private static func isReportable(_ error: any Error) -> Bool {
        switch error {
        case is CancellationError: false
        case let error as URLError where error.code == .cancelled: false
        case APIError.sessionExpired: false
        default: true
        }
    }
}
