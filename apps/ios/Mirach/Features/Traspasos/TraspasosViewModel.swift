import Foundation
import Observation

/// State of screen 25, «Confirmar traspaso propio»: the pairs the API suggests for a month and the
/// three things the person can do with each (confirm, discard) or with the last confirmation
/// (undo). The app decides nothing: every figure and every pair comes from the API.
@MainActor
@Observable
final class TraspasosViewModel {
    typealias Failure = DetalleBucketViewModel.Failure

    enum State: Equatable {
        case loading
        case loaded
        case failed(Failure)
    }

    /// What it takes to put a confirmation back: the id the API answered for it.
    struct Undo: Equatable {
        let traspasoId: String
    }

    enum Notice: Equatable {
        /// «Traspaso confirmado», with «Deshacer».
        case confirmed(String, undo: Undo)
        /// «No volveremos a sugerir este par.»: nothing to undo.
        case discarded(String)
        case failure(String)
    }

    private(set) var state: State = .loading
    private(set) var sugerencias: [TraspasoSugerido] = []
    /// The month on screen: the one asked for, and after a load the one the API answered for.
    private(set) var periodo: Periodo?
    private(set) var notice: Notice?
    /// The pair whose confirmation or discard is on its way.
    private(set) var savingId: String?
    private(set) var isUndoing = false
    /// A write succeeded: the screen that opened this one reads its own data again on the way back.
    private(set) var hasChanged = false

    private let api: any MirachAPI
    private let onChanged: @MainActor () -> Void
    private var needsLoad = true

    /// `periodo` `nil` lets the API resolve the latest month with movements.
    init(api: any MirachAPI, periodo: Periodo?, onChanged: @escaping @MainActor () -> Void = {}) {
        self.api = api
        self.periodo = periodo
        self.onChanged = onChanged
    }

    var isBusy: Bool { savingId != nil || isUndoing }

    // MARK: loading

    /// Runs `load()` unless a load already finished: the task restarts on every appearance.
    func loadIfNeeded() async {
        guard needsLoad else { return }
        await load()
    }

    func load() async {
        state = .loading
        notice = nil
        await read()
    }

    /// «Reintentar».
    func retry() async {
        await load()
    }

    /// Reads the pairs. A failure shows the screen's load error only when there is nothing on screen.
    @discardableResult
    private func read() async -> Bool {
        do {
            let result = try await api.traspasosSugeridos(periodo: periodo)
            periodo = result.periodo
            sugerencias = result.sugerencias
            state = .loaded
            needsLoad = false
            return true
        } catch {
            guard let failure = DetalleBucketViewModel.failure(for: error) else {
                // Cancelled (the screen went away) or the session ended: the next appearance runs again.
                needsLoad = state != .loaded
                return false
            }
            needsLoad = false
            if state != .loaded { state = .failed(failure) }
            return false
        }
    }

    // MARK: confirm, discard, undo

    func confirm(_ pair: TraspasoSugerido) async {
        guard !isBusy else { return }
        savingId = pair.id
        defer { savingId = nil }
        do {
            let id = try await api.confirmarTraspaso(cargoId: pair.cargo.id, abonoId: pair.abono.id)
            sugerencias.removeAll { $0.id == pair.id }
            hasChanged = true
            notice = .confirmed(TraspasosPresentation.confirmedNotice, undo: Undo(traspasoId: id))
        } catch {
            await failed(error)
        }
    }

    func discard(_ pair: TraspasoSugerido) async {
        guard !isBusy else { return }
        savingId = pair.id
        defer { savingId = nil }
        do {
            try await api.descartarTraspaso(cargoId: pair.cargo.id, abonoId: pair.abono.id)
            sugerencias.removeAll { $0.id == pair.id }
            hasChanged = true
            notice = .discarded(TraspasosPresentation.discardedNotice)
        } catch {
            await failed(error)
        }
    }

    /// «Deshacer»: deletes the confirmed transfer and reads the pairs again, so the pair comes back
    /// the way the API suggests it (the app does not rebuild it).
    func undo() async {
        guard !isBusy, case .confirmed(_, let undo)? = notice else { return }
        isUndoing = true
        defer { isUndoing = false }
        do {
            try await api.deshacerTraspaso(id: undo.traspasoId)
        } catch {
            await failed(error)
            return
        }
        notice = nil
        hasChanged = true
        await read()
    }

    /// Called when the screen goes away: tells the host to read its data again if anything changed.
    func finish() {
        guard hasChanged else { return }
        hasChanged = false
        onChanged()
    }

    /// A write failed. The answers about the pair itself (400, 404, 409) say so and read the list
    /// again; a connection or server problem leaves the list as it is.
    private func failed(_ error: any Error) async {
        switch error {
        case let error as TraspasoError:
            notice = .failure(TraspasosPresentation.message(for: error))
            await read()
        default:
            switch DetalleBucketViewModel.failure(for: error) {
            case nil: break
            case .connection?: notice = .failure(TraspasosPresentation.saveFailed(connection: true))
            case .server?, .plusRequired?: notice = .failure(TraspasosPresentation.saveFailed(connection: false))
            }
        }
    }
}

/// The entry that opens screen 25 from another screen: the number of pairs it would show. The
/// entry never blocks its screen, so any failure counts as "nothing to review".
enum TraspasosEntry {
    static func count(api: any MirachAPI, periodo: Periodo?) async -> Int {
        (try? await api.traspasosSugeridos(periodo: periodo))?.sugerencias.count ?? 0
    }
}
