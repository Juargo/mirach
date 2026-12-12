import Foundation
import Observation

/// State of "Detalle de bucket": one bucket and month at a time, plus the reclassification of
/// a movement (a sheet over the list) and the creation of a category from that sheet.
@MainActor
@Observable
final class DetalleBucketViewModel {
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
        case loaded(BucketDetalle)
        case failed(Failure)
    }

    /// The user's categories, loaded the first time the sheet opens.
    enum CatalogState: Equatable {
        case idle
        case loading
        case loaded(CatalogoCategorias)
        case failed
    }

    /// A move to another bucket, waiting for the person to confirm it (it changes the month's maths).
    struct BucketChange: Equatable {
        let movement: MovimientoBucket
        let category: CategoriaCatalogo
        /// The month whose similar movements move too, when the person marked «Aplicar a…».
        var aplicarAParecidos: Periodo? = nil
    }

    /// The picked category with a suggested pattern (CLA-03): the sheet adds «Aplicar a “…”» over
    /// «Guardar».
    struct SimilarSuggestion: Equatable {
        let movement: MovimientoBucket
        let category: CategoriaCatalogo
        let parecidos: Parecidos
    }

    /// A move that went through, for a screen that offers to undo it (the Movimientos tab).
    struct Move: Equatable {
        let movement: MovimientoBucket
        /// The category the movement was in; `nil` is «Sin categoría».
        let previousCategoryId: String?
        let result: Reclasificacion
        /// The move also sent the similar movements and saved a pattern.
        let appliedToSimilar: Bool
    }

    /// A toggle of «Ignorar movimiento» that went through, for a screen that offers to undo it.
    struct Ignore: Equatable {
        let movement: MovimientoBucket
        /// The state the movement is in now.
        let ignorado: Bool
    }

    let bucket: Bucket
    private(set) var state: State = .loading
    /// The month on screen (or being loaded).
    private(set) var periodo: Periodo
    /// Months with movements, most recent first. Empty until loaded or if that call failed:
    /// the detail does not depend on it.
    private(set) var periodos: [Periodo] = []

    private(set) var catalog: CatalogState = .idle
    /// The movement the sheet is open for, or `nil` when it is closed.
    private(set) var sheetMovement: MovimientoBucket?
    private(set) var pendingChange: BucketChange?
    /// The movement being sent to the server: it shows progress and nothing else can be done.
    private(set) var reclassifyingId: String?
    /// A message inside the sheet (the move failed but the sheet stays open to try again).
    private(set) var sheetNotice: String?
    /// A message on the screen (the list is out of date, the movement is gone).
    private(set) var notice: String?
    /// What VoiceOver announces after a successful move: «Movida a Deseos · Ropa».
    private(set) var announcement: String?

    /// The category picked in the sheet (Figma 09): highlighted, and sent only on «Guardar».
    private(set) var selection: CategoriaCatalogo?
    /// Set after picking a category the API suggests a pattern for; `nil` hides the checkbox.
    private(set) var suggestion: SimilarSuggestion?
    /// The «Aplicar a “…”» checkbox; off by default.
    var applyToSimilar = false
    /// Asking the API for similar movements: the sheet waits, nothing else can be chosen.
    private(set) var isCheckingSimilar = false

    private(set) var isCreatingCategory = false
    private(set) var categoryFormErrors = SubirCartolaViewModel.CategoryFormErrors()
    /// Grows by one with every category created: the form closes when it changes.
    private(set) var createdCategoryCount = 0

    private let api: any MirachAPI
    /// Told once per successful move: the Resumen's figures changed too.
    private let onReclassified: @MainActor () -> Void
    /// Awaited after a successful move, before the list is read again.
    private let onMoved: @MainActor (Move) async -> Void
    /// Awaited after a successful ignore toggle, before the list is read again.
    private let onIgnored: @MainActor (Ignore) async -> Void
    /// Awaited after a manual movement was deleted, before the list is read again.
    private let onDeleted: @MainActor (MovimientoBucket) async -> Void
    /// Bumped on every detail request so a late answer for an older choice is dropped.
    private var generation = 0
    private var needsLoad = true
    /// Bumped on every catalog read and every reset, so an answer for an older catalog is dropped.
    private var catalogGeneration = 0

    init(
        api: any MirachAPI, bucket: Bucket, periodo: Periodo,
        onReclassified: @escaping @MainActor () -> Void = {},
        onMoved: @escaping @MainActor (Move) async -> Void = { _ in },
        onIgnored: @escaping @MainActor (Ignore) async -> Void = { _ in },
        onDeleted: @escaping @MainActor (MovimientoBucket) async -> Void = { _ in }
    ) {
        self.api = api
        self.onMoved = onMoved
        self.onIgnored = onIgnored
        self.onDeleted = onDeleted
        self.bucket = bucket
        self.periodo = periodo
        self.onReclassified = onReclassified
    }

    /// The next older month that has data (the list is most recent first), if any.
    var anterior: Periodo? { neighbour(offset: 1) }
    /// The next newer month that has data, if any.
    var siguiente: Periodo? { neighbour(offset: -1) }

    // MARK: detail

    /// Runs `load()` unless the screen already finished one: its task restarts on every
    /// appearance, and one cancelled midway (the screen went away) must run again.
    func loadIfNeeded() async {
        guard needsLoad else { return }
        await load()
    }

    func load() async {
        state = .loading
        async let months = fetchPeriodos()
        await fetch(periodo: periodo)
        if let months = await months { periodos = months }
    }

    /// "Reintentar": the same query that failed, again.
    func retry() async {
        state = .loading
        await fetch(periodo: periodo)
        if periodos.isEmpty, let months = await fetchPeriodos() { periodos = months }
    }

    /// Pull to refresh: repeats the query without blanking the list, and keeps it if it fails.
    func refresh() async {
        guard case .loaded = state else { return await retry() }
        switch await fetch(periodo: periodo, keepingContentOnFailure: true) {
        case true?: notice = nil
        case false?: notice = "No se pudo actualizar la lista."
        case nil: break
        }
    }

    func select(_ periodo: Periodo) async {
        state = .loading
        notice = nil
        await fetch(periodo: periodo)
    }

    // MARK: the catalog changed elsewhere

    /// A category was written (renamed, moved, deleted...): the groups may be out of date and the
    /// sheet's catalog certainly is. The list is read again without blanking it.
    func catalogDidChange() async {
        // Read the next time the sheet opens; if it is open now, read it at once.
        catalogGeneration += 1
        catalog = .idle
        if sheetMovement != nil { await loadCatalog() }
        guard case .loaded = state else { return }
        if await fetch(periodo: periodo, keepingContentOnFailure: true) == false {
            notice = "El cambio se aplicó, pero no pudimos actualizar la lista. Desliza hacia abajo para actualizar."
        }
    }

    /// The category detail (opened from a group header) deleted the category.
    func categoryDeleted(named name: String) {
        announcement = "Categoría «\(name)» eliminada"
    }

    private func neighbour(offset: Int) -> Periodo? {
        guard let index = periodos.firstIndex(of: periodo) else { return nil }
        let target = index + offset
        return periodos.indices.contains(target) ? periodos[target] : nil
    }

    /// Any answer that is still current (also from `retry`, `refresh` or `select`) marks the screen
    /// as loaded; a cancelled call does not, so the next appearance runs again.
    /// `true`: the detail on screen is now fresh. `false`: the request failed. `nil`: a newer
    /// request took over (or the call was cancelled), so there is nothing to report.
    @discardableResult
    private func fetch(periodo: Periodo, keepingContentOnFailure: Bool = false) async -> Bool? {
        self.periodo = periodo
        generation += 1
        let mine = generation
        do {
            let detalle = try await api.bucketDetalle(bucket: bucket, periodo: periodo)
            guard mine == generation else { return nil }
            needsLoad = false
            state = .loaded(detalle)
            return true
        } catch {
            guard mine == generation, Self.failure(for: error) != nil else { return nil }
            needsLoad = false
            if !keepingContentOnFailure, let failure = Self.failure(for: error) { state = .failed(failure) }
            return false
        }
    }

    private func fetchPeriodos() async -> [Periodo]? {
        try? await api.periodos()
    }

    /// `nil` means "show nothing": the request was cancelled (the screen went away) or the
    /// session expired, in which case the root view is already switching to sign-in.
    static func failure(for error: any Error) -> Failure? {
        switch error {
        case is CancellationError: nil
        case APIError.sessionExpired: nil
        case APIError.plusRequired: .plusRequired
        case let error as URLError where error.code == .cancelled: nil
        case is URLError: .connection
        default: .server
        }
    }

    // MARK: reclassification

    /// Opens the sheet for a movement; the catalog loads the first time only.
    func beginReclassify(_ movement: MovimientoBucket) async {
        guard reclassifyingId == nil else { return }
        sheetMovement = movement
        sheetNotice = nil
        clearSelection()
        announcement = nil
        notice = nil
        if catalog == .idle { await loadCatalog() }
    }

    func dismissSheet() {
        guard reclassifyingId == nil else { return }
        sheetMovement = nil
        pendingChange = nil
        sheetNotice = nil
        clearSelection()
    }

    private func clearSelection() {
        selection = nil
        suggestion = nil
        applyToSimilar = false
    }

    /// "Reintentar" inside the sheet after the catalog failed.
    func retryCatalog() async {
        guard catalog == .failed else { return }
        await loadCatalog()
    }

    private func loadCatalog() async {
        catalogGeneration += 1
        let mine = catalogGeneration
        catalog = .loading
        do {
            let result = try await api.categorias()
            guard mine == catalogGeneration else { return }
            catalog = .loaded(result)
        } catch {
            guard mine == catalogGeneration else { return }
            // A rejected session is already being handled; either way the sheet offers a retry.
            catalog = .failed
        }
    }

    /// The person picked a category in the sheet: it is only selected (Figma 09), nothing is sent
    /// until «Guardar». The API is asked for a suggested pattern (CLA-03) so the sheet can offer
    /// «Aplicar a “…”»; a failed lookup only hides the checkbox. Picking the category the movement
    /// already has leaves nothing to save.
    func choose(categoryId: String) async {
        guard reclassifyingId == nil, pendingChange == nil, !isCheckingSimilar, let movement = sheetMovement,
              case .loaded(let categories) = catalog, let category = categories.categoria(id: categoryId)
        else { return }
        clearSelection()
        guard category.id != currentCategoryId(of: movement) else { return }
        selection = category
        isCheckingSimilar = true
        let parecidos = try? await api.parecidos(transaccionId: movement.id, categoriaId: category.id, periodo: periodo)
        isCheckingSimilar = false
        // The sheet was closed (or opened for another movement) meanwhile.
        guard sheetMovement == movement, selection == category else { return }
        if let parecidos, parecidos.patron != nil {
            suggestion = SimilarSuggestion(movement: movement, category: category, parecidos: parecidos)
        }
    }

    /// Whether «Guardar» can be tapped: a category is picked and nothing else is going on.
    var canSave: Bool {
        selection != nil && sheetMovement != nil && reclassifyingId == nil && pendingChange == nil && !isCheckingSimilar
    }

    /// «Guardar»: the picked category, applied to the similar ones when marked. Another bucket asks
    /// for confirmation first.
    func save() async {
        guard canSave, let movement = sheetMovement, let category = selection else { return }
        let aplicar = suggestion != nil && applyToSimilar ? periodo : nil
        if category.bucket != bucket {
            pendingChange = BucketChange(movement: movement, category: category, aplicarAParecidos: aplicar)
        } else {
            await move(movement, to: category, aplicarAParecidos: aplicar)
        }
    }

    func confirmBucketChange() async {
        guard reclassifyingId == nil, let change = pendingChange else { return }
        pendingChange = nil
        await move(change.movement, to: change.category, aplicarAParecidos: change.aplicarAParecidos)
    }

    /// «Cancelar»: nothing is sent; the sheet stays open with the selection and the checkbox.
    func cancelBucketChange() {
        pendingChange = nil
    }

    func currentCategoryId(of movement: MovimientoBucket) -> String? {
        guard case .loaded(let detalle) = state else { return nil }
        return detalle.grupos.first { $0.transacciones.contains { $0.id == movement.id } }?.categoriaId
    }

    private func move(_ movement: MovimientoBucket, to category: CategoriaCatalogo, aplicarAParecidos: Periodo?) async {
        reclassifyingId = movement.id
        sheetNotice = nil
        let previousCategoryId = currentCategoryId(of: movement)
        let result: Reclasificacion
        do {
            result = try await api.reclasificar(
                transaccionId: movement.id, categoriaId: category.id, aplicarAParecidos: aplicarAParecidos
            )
        } catch {
            reclassifyingId = nil
            await handleMoveFailure(error)
            return
        }
        reclassifyingId = nil
        sheetMovement = nil
        clearSelection()
        announcement = DetalleBucketPresentation.movedAnnouncement(result)
        await onMoved(Move(
            movement: movement, previousCategoryId: previousCategoryId, result: result,
            appliedToSimilar: aplicarAParecidos != nil
        ))
        onReclassified()
        // The movement may have changed group or left this bucket: ask again.
        if await fetch(periodo: periodo, keepingContentOnFailure: true) == false {
            notice = "Se movió, pero no pudimos actualizar la lista. Desliza hacia abajo para actualizar."
        }
    }

    private func handleMoveFailure(_ error: any Error) async {
        switch error {
        case ReclasificarError.categoryNotFound:
            sheetNotice = "Esa categoría ya no existe. Elige otra."
            clearSelection()
            await loadCatalog()
        case ReclasificarError.movementNotFound:
            sheetMovement = nil
            clearSelection()
            notice = "Ese movimiento ya no existe."
            await fetch(periodo: periodo, keepingContentOnFailure: true)
        case APIError.sessionExpired, is CancellationError:
            break
        case APIError.plusRequired:
            // The month is outside the free plan window (S14): the sheet stays open to leave or buy Plus.
            sheetNotice = PlusRequired.message
        case is URLError:
            sheetNotice = "No pudimos mover el movimiento. Revisa tu conexión e inténtalo de nuevo."
        default:
            sheetNotice = "No pudimos mover el movimiento. Inténtalo de nuevo."
        }
    }

    // MARK: ignore a movement (MOV-04)

    /// The sheet's «Ignorar movimiento» / «Volver a contarlo»: the opposite of what the movement
    /// is now. The totals are the API's: the list and the Resumen are read again, never computed.
    func toggleIgnored() async {
        guard reclassifyingId == nil, pendingChange == nil, let movement = sheetMovement else { return }
        let target = !movement.ignorado
        reclassifyingId = movement.id
        sheetNotice = nil
        do {
            _ = try await api.marcarIgnorado(transaccionId: movement.id, ignorado: target)
        } catch {
            reclassifyingId = nil
            await handleIgnoreFailure(error)
            return
        }
        reclassifyingId = nil
        sheetMovement = nil
        clearSelection()
        announcement = DetalleBucketPresentation.ignoredNotice(ignorado: target)
        await onIgnored(Ignore(movement: movement, ignorado: target))
        onReclassified()
        if await fetch(periodo: periodo, keepingContentOnFailure: true) == false {
            notice = "No se pudo actualizar la lista."
        }
    }

    private func handleIgnoreFailure(_ error: any Error) async {
        switch error {
        case ReclasificarError.movementNotFound:
            sheetMovement = nil
            clearSelection()
            notice = "Ese movimiento ya no existe."
            await fetch(periodo: periodo, keepingContentOnFailure: true)
        case APIError.sessionExpired, is CancellationError:
            break
        case is URLError:
            sheetNotice = DetalleBucketPresentation.ignoreFailed(connection: true)
        default:
            sheetNotice = DetalleBucketPresentation.ignoreFailed(connection: false)
        }
    }

    // MARK: delete a manual movement (MOV-09)

    /// The movement the delete confirmation is about; `nil` when no confirmation is showing.
    private(set) var pendingDeletion: MovimientoBucket?

    /// Only a movement typed by hand can be deleted; one from a cartola is removed with its import.
    var canDeleteSheetMovement: Bool { sheetMovement?.esManual == true }

    /// «Eliminar movimiento» in the sheet: asks for the confirmation, which says what it costs.
    func askToDelete() {
        guard reclassifyingId == nil, pendingChange == nil, let movement = sheetMovement, movement.esManual else { return }
        pendingDeletion = movement
    }

    func cancelDeletion() {
        pendingDeletion = nil
    }

    /// «Eliminar» in the confirmation. The list and the Resumen are read again, never edited here.
    /// A 404 means the movement is gone already (or never was manual): the list drops it too.
    func confirmDeletion() async {
        guard reclassifyingId == nil, let movement = sheetMovement, movement.esManual else { return }
        pendingDeletion = nil
        reclassifyingId = movement.id
        sheetNotice = nil
        do {
            try await api.eliminarMovimiento(id: movement.id)
        } catch ReclasificarError.movementNotFound {
            reclassifyingId = nil
            sheetMovement = nil
            clearSelection()
            notice = RegistroManualPresentation.deleteGone
            onReclassified()
            await fetch(periodo: periodo, keepingContentOnFailure: true)
            return
        } catch {
            reclassifyingId = nil
            switch error {
            case APIError.sessionExpired, is CancellationError: break
            case is URLError: sheetNotice = RegistroManualPresentation.deleteFailed(connection: true)
            default: sheetNotice = RegistroManualPresentation.deleteFailed(connection: false)
            }
            return
        }
        reclassifyingId = nil
        sheetMovement = nil
        clearSelection()
        announcement = RegistroManualPresentation.deleted
        await onDeleted(movement)
        onReclassified()
        if await fetch(periodo: periodo, keepingContentOnFailure: true) == false {
            notice = "No se pudo actualizar la lista."
        }
    }

    // MARK: create a category from the sheet

    func resetCategoryForm() {
        categoryFormErrors = SubirCartolaViewModel.CategoryFormErrors()
    }

    /// "Crear" in the form: on success the category joins the catalog, the form closes and the new
    /// category is picked, waiting for «Guardar» like any other.
    func createCategory(_ new: NuevaCategoria) async {
        guard let movement = sheetMovement, case .loaded(let categories) = catalog,
              !isCreatingCategory, reclassifyingId == nil
        else { return }
        isCreatingCategory = true
        categoryFormErrors = SubirCartolaViewModel.CategoryFormErrors()
        let category: CategoriaCatalogo
        do {
            category = try await api.crearCategoria(new)
        } catch {
            isCreatingCategory = false
            if case APIError.sessionExpired = error { return }
            categoryFormErrors = SubirCartolaViewModel.formErrors(for: error)
            return
        }
        isCreatingCategory = false
        // The server confirmed it: usable at once.
        catalog = .loaded(CatalogoCategorias(categorias: categories.categorias + [category]))
        createdCategoryCount += 1
        guard sheetMovement == movement else { return }
        await choose(categoryId: category.id)
    }
}
