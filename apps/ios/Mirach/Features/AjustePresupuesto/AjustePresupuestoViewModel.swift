import Foundation
import Observation

/// State of "Ingreso mensual" (screen 48, PER-02) and "Inicio del mes" (screen 51, PER-08): both
/// read the stored budget, change one field of it and save with `PUT /api/perfil/presupuesto`.
@MainActor
@Observable
final class AjustePresupuestoViewModel {
    enum Ajuste: Equatable {
        case ingreso
        case diaCorte
    }

    enum Failure: Equatable {
        /// No answer from the server (offline, timeout).
        case connection
        /// The server answered with something the app cannot use, a 400 included.
        case server
        /// 403 `PLAN_PLUS_REQUERIDO`.
        case plusRequired
    }

    enum LoadState: Equatable {
        case loading
        case loaded
        case failed(Failure)
    }

    enum SaveState: Equatable {
        case idle
        case saving
        case saved
        case failed(Failure)
    }

    /// The days of the month a financial month can start on.
    static let dias = Array(1...28)

    let ajuste: Ajuste
    private(set) var loadState: LoadState = .loading
    private(set) var saveState: SaveState = .idle
    /// The income as typed, with the thousands separator; empty while there is none.
    private(set) var incomeText = ""
    private(set) var diaCorte = 1

    /// What the server has: to know whether there is anything to save, and what travels with it.
    private var stored: PresupuestoActual?
    private let api: any MirachAPI
    /// Runs once after a successful save, so the Resumen reads its new numbers.
    private let onSaved: @MainActor () -> Void

    init(ajuste: Ajuste, api: any MirachAPI, onSaved: @escaping @MainActor () -> Void = {}) {
        self.ajuste = ajuste
        self.api = api
        self.onSaved = onSaved
    }

    var income: Int? { PesoInput.amount(from: incomeText) }

    /// "Guardar": loaded, a valid value that differs from the stored one, no save in flight.
    var canSave: Bool {
        guard loadState == .loaded, saveState != .saving, let stored else { return false }
        switch ajuste {
        case .ingreso:
            guard let income, income > 0 else { return false }
            return income != stored.ingresoDeclarado
        case .diaCorte:
            return diaCorte != stored.diaCorte
        }
    }

    var saveFailureMessage: String? {
        guard case .failed(let failure) = saveState else { return nil }
        switch failure {
        case .connection: return AjustePresupuestoCopy.connection
        case .server: return AjustePresupuestoCopy.saveServer
        case .plusRequired: return PlusRequired.message
        }
    }

    var loadFailureMessage: String? {
        guard case .failed(let failure) = loadState else { return nil }
        return failure == .connection ? AjustePresupuestoCopy.connection : AjustePresupuestoCopy.loadServer
    }

    func load() async {
        loadState = .loading
        do {
            apply(try await api.presupuestoActual())
            loadState = .loaded
        } catch {
            // A 401 or a cancellation: no message, the root view is switching to sign-in.
            guard let failure = Self.failure(for: error) else { return }
            loadState = .failed(failure)
        }
    }

    func setIncomeText(_ text: String) {
        guard loadState == .loaded, saveState != .saving else { return }
        incomeText = PesoInput.display(text)
        clearFailure()
    }

    func selectDia(_ dia: Int) {
        guard loadState == .loaded, saveState != .saving, Self.dias.contains(dia) else { return }
        diaCorte = dia
        clearFailure()
    }

    func save() async {
        guard canSave, let stored else { return }
        saveState = .saving
        do {
            switch ajuste {
            case .ingreso:
                guard let income else { return }
                apply(try await api.guardarIngresoDeclarado(income, sobre: stored))
            case .diaCorte:
                apply(try await api.guardarDiaCorte(diaCorte, sobre: stored))
            }
            saveState = .saved
            onSaved()
        } catch {
            // What was typed stays for another try.
            if let failure = Self.failure(for: error) {
                saveState = .failed(failure)
            } else {
                saveState = .idle
            }
        }
    }

    private func apply(_ actual: PresupuestoActual) {
        stored = actual
        incomeText = actual.ingresoDeclarado.map { PesoInput.display(String($0)) } ?? ""
        diaCorte = actual.diaCorte
    }

    private func clearFailure() {
        if case .failed = saveState { saveState = .idle }
    }

    /// `nil` means "show nothing": cancelled, or the session expired.
    private static func failure(for error: any Error) -> Failure? {
        switch error {
        case is CancellationError, APIError.sessionExpired: nil
        case APIError.plusRequired: .plusRequired
        case let error as URLError where error.code == .cancelled: nil
        case is URLError: .connection
        default: .server
        }
    }
}

/// The words of both screens. The note is the fixed text under the title (no extra dialog).
enum AjustePresupuestoCopy {
    static let incomeRowTitle = "Ingreso mensual"
    static let incomeNote = "Con tu ingreso calculamos las metas de cada bloque. Puedes cambiarlo cuando quieras."
    static let incomeLabel = "Ingreso mensual"
    static let dayRowTitle = "Inicio del mes"
    static let dayNote = "Al cambiarlo, recalculamos todos tus meses con el día de inicio nuevo."
    static let dayLabel = "Día de inicio"
    static let dayHint = "El día 1 es el mes calendario."
    static let loading = "Cargando tu presupuesto…"
    static let connection = "Problema de conexión. Revisa tu conexión e inténtalo de nuevo."
    static let loadServer = "No pudimos cargar tu presupuesto. Inténtalo de nuevo en unos segundos."
    static let saveServer = "No pudimos guardar. Inténtalo de nuevo."
}
