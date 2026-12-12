import Foundation
import Observation

/// State of "Ingresos del mes": the incomes of one month at a time, and ignoring one of them
/// (MOV-04). The totals are the API's: after a change the list is read again, never computed.
@MainActor
@Observable
final class IngresosViewModel {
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
        case loaded(IngresosMes)
        case failed(Failure)
    }

    private(set) var state: State = .loading
    /// The month on screen (or being loaded).
    private(set) var periodo: Periodo
    /// Months with movements, most recent first. Empty until loaded or if that call failed:
    /// the list does not depend on it.
    private(set) var periodos: [Periodo] = []

    /// Set when a pull to refresh failed and the list on screen is the previous answer.
    private(set) var refreshNotice: String?

    /// «Deshacer» of an ignore toggle: the same call with the value the income had before.
    struct IgnoreUndo: Equatable {
        let transaccionId: String
        let ignorado: Bool
    }

    /// What the last ignore toggle (or its undo) said: «Movimiento ignorado» with «Deshacer», or
    /// what went wrong.
    struct Notice: Equatable {
        let text: String
        var undo: IgnoreUndo?
        var isFailure = false
    }

    /// The income whose actions are showing (a tap on its row).
    private(set) var chosen: Ingreso?
    private(set) var notice: Notice?
    /// A toggle or its undo is on its way; another one waits.
    private(set) var isUpdating = false

    private let api: any MirachAPI
    /// Called after a change went through, so the Resumen reads its figures again.
    private let onChanged: @MainActor () -> Void
    /// Bumped on every request so a late answer for an older choice is dropped.
    private var generation = 0
    private var needsLoad = true

    init(api: any MirachAPI, periodo: Periodo, onChanged: @escaping @MainActor () -> Void = {}) {
        self.api = api
        self.periodo = periodo
        self.onChanged = onChanged
    }

    /// The next older month that has data (the list is most recent first), if any.
    var anterior: Periodo? { neighbour(offset: 1) }
    /// The next newer month that has data, if any.
    var siguiente: Periodo? { neighbour(offset: -1) }

    /// Runs `load()` unless the screen already finished one: its task restarts on every
    /// appearance, and one cancelled midway (the screen went away) must run again.
    func loadIfNeeded() async {
        guard needsLoad else { return }
        await load()
    }

    func load() async {
        state = .loading
        refreshNotice = nil
        async let months = fetchPeriodos()
        await fetch(periodo: periodo)
        if let months = await months { periodos = months }
    }

    /// "Reintentar": the same query that failed, again.
    func retry() async {
        state = .loading
        refreshNotice = nil
        await fetch(periodo: periodo)
        if periodos.isEmpty, let months = await fetchPeriodos() { periodos = months }
    }

    /// Pull to refresh: repeats the query without blanking the list, and keeps it if it fails.
    func refresh() async {
        guard case .loaded = state else { return await retry() }
        await fetch(periodo: periodo, keepingContentOnFailure: true)
    }

    func select(_ periodo: Periodo) async {
        state = .loading
        refreshNotice = nil
        await fetch(periodo: periodo)
    }

    // MARK: ignore an income (MOV-04)

    func choose(_ ingreso: Ingreso) {
        guard !isUpdating else { return }
        chosen = ingreso
    }

    func dismissChoice() {
        chosen = nil
    }

    /// «Ignorar movimiento» / «Volver a contarlo»: the opposite of what `ingreso` is now. It takes
    /// the income itself because the dialog clears `chosen` as it closes, before this runs.
    func toggleIgnored(_ ingreso: Ingreso) async {
        guard !isUpdating else { return }
        let target = !ingreso.ignorado
        chosen = nil
        notice = nil
        isUpdating = true
        defer { isUpdating = false }
        do {
            _ = try await api.marcarIgnorado(transaccionId: ingreso.id, ignorado: target)
        } catch {
            await handleIgnoreFailure(error)
            return
        }
        notice = Notice(
            text: DetalleBucketPresentation.ignoredNotice(ignorado: target),
            undo: IgnoreUndo(transaccionId: ingreso.id, ignorado: ingreso.ignorado)
        )
        onChanged()
        await fetch(periodo: periodo, keepingContentOnFailure: true)
    }

    /// «Deshacer»: the same call as the toggle, sent the other way.
    func undo() async {
        guard !isUpdating, let undo = notice?.undo else { return }
        isUpdating = true
        defer { isUpdating = false }
        do {
            _ = try await api.marcarIgnorado(transaccionId: undo.transaccionId, ignorado: undo.ignorado)
        } catch {
            switch Self.failure(for: error) {
            case nil: break
            case .connection?: notice = Notice(text: MovimientosPresentation.undoFailed(connection: true), isFailure: true)
            case .server?: notice = Notice(text: MovimientosPresentation.undoFailed(connection: false), isFailure: true)
            case .plusRequired?: notice = Notice(text: PlusRequired.message, isFailure: true)
            }
            return
        }
        notice = nil
        onChanged()
        await fetch(periodo: periodo, keepingContentOnFailure: true)
    }

    // MARK: delete a manual income (MOV-09)

    private(set) var pendingDeletion: Ingreso?

    /// «Eliminar movimiento» in the income's actions: only one typed by hand, and only after the
    /// confirmation, which says what it costs.
    func askToDelete(_ ingreso: Ingreso) {
        guard !isUpdating, ingreso.esManual else { return }
        pendingDeletion = ingreso
    }

    func cancelDeletion() {
        pendingDeletion = nil
    }

    /// «Eliminar» in the confirmation. The list and the Resumen are read again, never edited here.
    func confirmDeletion() async {
        guard !isUpdating, let ingreso = pendingDeletion, ingreso.esManual else { return }
        pendingDeletion = nil
        notice = nil
        isUpdating = true
        defer { isUpdating = false }
        do {
            try await api.eliminarMovimiento(id: ingreso.id)
        } catch ReclasificarError.movementNotFound {
            notice = Notice(text: RegistroManualPresentation.deleteGone, isFailure: true)
            onChanged()
            await fetch(periodo: periodo, keepingContentOnFailure: true)
            return
        } catch {
            switch error {
            case APIError.sessionExpired, is CancellationError: break
            case let error as URLError where error.code == .cancelled: break
            case is URLError:
                notice = Notice(text: RegistroManualPresentation.deleteFailed(connection: true), isFailure: true)
            default:
                notice = Notice(text: RegistroManualPresentation.deleteFailed(connection: false), isFailure: true)
            }
            return
        }
        notice = Notice(text: RegistroManualPresentation.deleted)
        onChanged()
        await fetch(periodo: periodo, keepingContentOnFailure: true)
    }

    private func handleIgnoreFailure(_ error: any Error) async {
        switch error {
        case ReclasificarError.movementNotFound:
            notice = Notice(text: "Ese movimiento ya no existe.", isFailure: true)
            await fetch(periodo: periodo, keepingContentOnFailure: true)
        case APIError.sessionExpired, is CancellationError:
            break
        case let error as URLError where error.code == .cancelled:
            break
        case is URLError:
            notice = Notice(text: DetalleBucketPresentation.ignoreFailed(connection: true), isFailure: true)
        default:
            notice = Notice(text: DetalleBucketPresentation.ignoreFailed(connection: false), isFailure: true)
        }
    }

    private func neighbour(offset: Int) -> Periodo? {
        guard let index = periodos.firstIndex(of: periodo) else { return nil }
        let target = index + offset
        return periodos.indices.contains(target) ? periodos[target] : nil
    }

    /// Any answer that is still current (also from `retry`, `refresh` or `select`) marks the screen
    /// as loaded; a cancelled call does not, so the next appearance runs again.
    /// `true`: the list on screen is now fresh. `false`: the request failed. `nil`: a newer
    /// request took over (or the call was cancelled), so there is nothing to report.
    @discardableResult
    private func fetch(periodo: Periodo, keepingContentOnFailure: Bool = false) async -> Bool? {
        self.periodo = periodo
        generation += 1
        let mine = generation
        do {
            let ingresos = try await api.ingresosMes(periodo: periodo)
            guard mine == generation else { return nil }
            needsLoad = false
            state = .loaded(ingresos)
            refreshNotice = nil
            return true
        } catch {
            guard mine == generation, let failure = Self.failure(for: error) else { return nil }
            needsLoad = false
            if keepingContentOnFailure {
                refreshNotice = "No se pudo actualizar la lista."
            } else {
                state = .failed(failure)
            }
            return false
        }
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
