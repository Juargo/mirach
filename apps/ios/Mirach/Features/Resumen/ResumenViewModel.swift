import Foundation
import Observation

/// State of "Resumen del mes": one month at a time, plus the list of months for the arrows.
@MainActor
@Observable
final class ResumenViewModel {
    enum Failure: Equatable {
        /// No answer from the server (offline, timeout).
        case connection
        /// The server answered with something the app cannot use (5xx, unexpected body).
        case server
        /// 403 `PLAN_PLUS_REQUERIDO`: the month is outside the free plan window (S14). Retrying cannot help.
        case plusRequired
    }

    enum State: Equatable {
        case loading
        case loaded(ResumenMes)
        case failed(Failure)
    }

    private(set) var state: State = .loading
    /// Months with movements, most recent first. Empty until loaded or if that call failed:
    /// the summary does not depend on it.
    /// What the Inicio says about the month on screen (S1). `nil` while loading, when the call
    /// failed (silently: the month does not depend on it) and when it is for another month.
    private(set) var lectura: LecturaMes?
    private(set) var periodos: [Periodo] = []
    /// PLA-09: "Tu prueba Plus termina en 3 días". `nil` outside the notice period and while the
    /// plan is unknown: the summary does not depend on it.
    private(set) var avisoFinDePrueba: String?

    /// The import whose «¿Te sirvió este resumen?» card is waiting for an answer; `nil` when
    /// there is none (S4: once per confirmed import).
    private(set) var teSirvioIngestaId: String?

    private let api: any MirachAPI
    private let handledStore: any TeSirvioHandledStore
    /// The month asked for; `nil` lets the API choose the latest one (first load).
    private var requested: Periodo?
    /// Bumped on every request so a late answer for an older choice is dropped.
    private var generation = 0

    init(api: any MirachAPI, handledStore: any TeSirvioHandledStore = InMemoryTeSirvioHandledStore()) {
        self.api = api
        self.handledStore = handledStore
    }

    /// A statement was just confirmed: the card asks once for that import, unless it was
    /// already answered or dismissed.
    func importConfirmed(ingestaId: String?) {
        guard let ingestaId, !handledStore.isHandled(ingestaId: ingestaId) else { return }
        teSirvioIngestaId = ingestaId
    }

    /// «Sí» or «No»: the card goes away at once and never returns for this import; a lost
    /// answer is not retried and shows no error.
    func answerTeSirvio(_ respuesta: RespuestaTeSirvio, at date: Date = .now) async {
        guard settleTeSirvio() else { return }
        await api.registrar(.respuestaTeSirvio(respuesta), ocurridoEn: date)
    }

    /// The close button: nothing is sent, the card never returns for this import.
    func dismissTeSirvio() {
        settleTeSirvio()
    }

    /// Records the import as handled and hides the card; `false` when no card was showing.
    @discardableResult
    private func settleTeSirvio() -> Bool {
        guard let ingestaId = teSirvioIngestaId else { return false }
        handledStore.markHandled(ingestaId: ingestaId)
        teSirvioIngestaId = nil
        return true
    }

    /// The next older month that has data (the list is most recent first), if any.
    var anterior: Periodo? { neighbour(offset: 1) }
    /// The next newer month that has data, if any.
    var siguiente: Periodo? { neighbour(offset: -1) }

    /// First load: the API picks the month; the month list loads alongside.
    func load() async {
        requested = nil
        state = .loading
        lectura = nil
        async let months = fetchPeriodos()
        async let plan: Void = fetchPlan()
        await fetch(periodo: nil)
        if let months = await months { periodos = months }
        await plan
    }

    /// "Reintentar": the same query that failed, again.
    func retry() async {
        state = .loading
        lectura = nil
        await fetch(periodo: requested)
        if periodos.isEmpty, let months = await fetchPeriodos() { periodos = months }
    }

    /// Pull to refresh: repeats the query for the month on screen without blanking it,
    /// and keeps the old month if the refresh fails.
    func refresh() async {
        guard case .loaded(let current) = state else { return await retry() }
        await fetch(periodo: current.periodo, isRefresh: true)
        if let months = await fetchPeriodos() { periodos = months }
        await fetchPlan()
    }

    func select(_ periodo: Periodo) async {
        state = .loading
        lectura = nil
        await fetch(periodo: periodo)
    }

    private func neighbour(offset: Int) -> Periodo? {
        guard case .loaded(let current) = state, let index = periodos.firstIndex(of: current.periodo) else {
            return nil
        }
        let target = index + offset
        return periodos.indices.contains(target) ? periodos[target] : nil
    }

    /// A refresh keeps the old month if it fails and is not a new view of the month (`resumen_visto`).
    private func fetch(periodo: Periodo?, isRefresh: Bool = false) async {
        requested = periodo
        generation += 1
        let mine = generation
        // Asked together with the summary, for the same period, under the same guard.
        async let reading = try? api.lectura(periodo: periodo)
        do {
            let mes = try await api.resumen(periodo: periodo)
            let lectura = await reading
            guard mine == generation else { return }
            state = .loaded(mes)
            if !isRefresh { announceView(of: mes) }
            self.lectura = lectura?.periodo == mes.periodo ? lectura : nil
        } catch {
            guard mine == generation, !isRefresh else { return }
            if let failure = Self.failure(for: error) { state = .failed(failure) }
        }
    }

    /// S2: fire and forget, so a slow or failed send never holds or changes the screen.
    private func announceView(of mes: ResumenMes) {
        let api = api
        Task { await api.registrar(.resumenVisto(conDatos: !mes.sinIngreso)) }
    }

    private func fetchPlan() async {
        // A failed check keeps what was known: the notice is not worth an error.
        guard let plan = try? await api.plan() else { return }
        avisoFinDePrueba = PlanEstado.avisoFinDePrueba(plan)
    }

    private func fetchPeriodos() async -> [Periodo]? {
        try? await api.periodos()
    }

    /// `nil` means "show nothing": the request was cancelled (the screen went away) or the
    /// session expired, in which case the root view is already switching to sign-in.
    private static func failure(for error: any Error) -> Failure? {
        switch error {
        case is CancellationError: nil
        case APIError.sessionExpired: nil
        case APIError.plusRequired: .plusRequired
        case let error as URLError where error.code == .cancelled: nil
        case is URLError: .connection
        default: .server
        }
    }
}
