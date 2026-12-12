import Foundation
import Observation

/// State of «Registrar a mano» (MOV-02): the form, the summary before saving, and the save. The
/// server decides what is valid; the checks here only spare a round trip for what is plainly missing.
@MainActor
@Observable
final class RegistroManualViewModel {
    enum Tipo: Equatable, Sendable { case gasto, ingreso }
    /// The fields a validation message can mark.
    enum Field: Hashable, Sendable { case fecha, descripcion, monto, categoria }
    enum Step: Equatable, Sendable { case formulario, resumen }
    enum CatalogState: Equatable { case idle, loading, loaded(CatalogoCategorias), failed }

    var tipo: Tipo = .gasto {
        didSet { if tipo != oldValue { fieldErrors[.categoria] = nil } }
    }
    /// What the amount field shows: digits grouped with dots. Set it through `setMonto`.
    private(set) var montoText = ""
    var descripcion = "" {
        didSet { fieldErrors[.descripcion] = nil }
    }
    var fecha: Date {
        didSet { fieldErrors[.fecha] = nil }
    }
    /// The category of an expense; always one of the catalog's.
    private(set) var categoria: CategoriaCatalogo?
    private(set) var catalog: CatalogState = .idle
    private(set) var step: Step = .formulario
    /// The POST is on its way: the confirm button is disabled.
    private(set) var isSaving = false
    private(set) var fieldErrors: [Field: String] = [:]
    /// A message no field explains (connection, server, Plus).
    private(set) var notice: String?

    private let api: any MirachAPI
    private let calendar: Calendar
    private let now: @Sendable () -> Date
    /// Told once with the announcement when the server saved the movement (201).
    private let onSaved: @MainActor (String) -> Void
    private var catalogGeneration = 0

    init(
        api: any MirachAPI, calendar: Calendar = .current, now: @escaping @Sendable () -> Date = { Date() },
        onSaved: @escaping @MainActor (String) -> Void = { _ in }
    ) {
        self.api = api
        self.calendar = calendar
        self.now = now
        self.onSaved = onSaved
        self.fecha = now()
    }

    /// The last day the date picker offers: today.
    var latestDate: Date { now() }

    /// Whole pesos, or `nil` while the field is empty.
    var monto: Int? { PesoInput.amount(from: montoText) }

    /// The text of the amount field as the person typed or pasted it.
    func setMonto(_ text: String) {
        montoText = PesoInput.display(text)
        fieldErrors[.monto] = nil
    }

    /// `true` when the 403 asked for Plus: the screen offers the plans under the notice.
    var needsPlus: Bool { notice == PlusRequired.message }

    // MARK: category

    /// Reads the catalog the first time (an expense needs it); a later call retries only after a failure.
    func loadCatalog() async {
        switch catalog {
        case .idle, .failed: break
        case .loading, .loaded: return
        }
        await readCatalog()
    }

    private func readCatalog() async {
        catalogGeneration += 1
        let mine = catalogGeneration
        catalog = .loading
        do {
            let loaded = try await api.categorias()
            guard mine == catalogGeneration else { return }
            catalog = .loaded(loaded)
            // A pick the new catalog no longer holds is dropped.
            if let pick = categoria { categoria = loaded.categoria(id: pick.id) }
        } catch {
            guard mine == catalogGeneration else { return }
            catalog = .failed
        }
    }

    func choose(categoryId: String) {
        guard case .loaded(let loaded) = catalog, let category = loaded.categoria(id: categoryId) else { return }
        categoria = category
        fieldErrors[.categoria] = nil
    }

    // MARK: summary

    /// «Continuar»: marks what is plainly wrong, or shows the summary. Nothing is sent yet.
    func review() {
        notice = nil
        var errors: [Field: String] = [:]
        if monto == nil || monto == 0 { errors[.monto] = RegistroManualPresentation.amountMissing }
        if trimmedDescription.isEmpty { errors[.descripcion] = RegistroManualPresentation.descriptionMissing }
        if calendar.startOfDay(for: fecha) > calendar.startOfDay(for: now()) {
            errors[.fecha] = RegistroManualPresentation.dateInFuture
        }
        if tipo == .gasto, categoria == nil { errors[.categoria] = RegistroManualPresentation.categoryMissing }
        fieldErrors = errors
        step = errors.isEmpty ? .resumen : .formulario
    }

    /// «Editar» on the summary: back to the form with everything still typed.
    func edit() {
        notice = nil
        step = .formulario
    }

    var trimmedDescription: String { descripcion.trimmingCharacters(in: .whitespacesAndNewlines) }

    /// `YYYY-MM-DD` of the chosen day in the person's calendar.
    var wireDate: String {
        let parts = calendar.dateComponents([.year, .month, .day], from: fecha)
        return String(format: "%04d-%02d-%02d", parts.year ?? 0, parts.month ?? 0, parts.day ?? 0)
    }

    // MARK: saving

    /// «Guardar» on the summary. Ignored while a save runs, so a double tap never sends two.
    func confirm() async {
        guard step == .resumen, !isSaving, let nuevo = request() else { return }
        isSaving = true
        notice = nil
        defer { isSaving = false }
        do {
            try await api.registrarMovimiento(nuevo)
        } catch {
            await handleFailure(error)
            return
        }
        onSaved(RegistroManualPresentation.saved)
    }

    private func request() -> MovimientoManualNuevo? {
        guard let monto else { return nil }
        switch tipo {
        case .ingreso:
            return MovimientoManualNuevo(clase: .ingreso, fecha: wireDate, descripcion: trimmedDescription, monto: monto)
        case .gasto:
            guard let categoria else { return nil }
            return MovimientoManualNuevo(
                clase: .gasto(bucket: categoria.bucket, categoriaId: categoria.id),
                fecha: wireDate, descripcion: trimmedDescription, monto: monto
            )
        }
    }

    private func handleFailure(_ error: any Error) async {
        switch error {
        case MovimientoManualError.rejected(let code, _):
            guard let mark = Self.mark(forCode: code) else {
                notice = RegistroManualPresentation.failed(connection: false)
                return
            }
            fieldErrors = [mark.field: mark.text]
            step = .formulario
            // The catalog changed under the form: read it again; a pick it no longer holds is dropped.
            if mark.field == .categoria { await readCatalog() }
        case APIError.plusRequired:
            notice = PlusRequired.message
        case APIError.sessionExpired, is CancellationError:
            break
        case let error as URLError where error.code == .cancelled:
            break
        case is URLError:
            notice = RegistroManualPresentation.failed(connection: true)
        default:
            notice = RegistroManualPresentation.failed(connection: false)
        }
    }
}
