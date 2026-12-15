import Foundation
import Observation

/// State machine of "Subir cartola" (`docs/catalogo/flujos/subir-cartola.md`).
///
/// The password and the staged file live in private properties, never in `state`, so they
/// cannot leak through a screen, a log line or a test failure message.
@MainActor
@Observable
final class SubirCartolaViewModel {
    enum State: Equatable {
        /// Checking the consent: nothing to show yet. Also where the end of a session leaves the flow.
        case preparando
        /// The PRI-02 consent screen. `failed`: the last acceptance did not reach the server.
        case consentimiento(failed: Bool)
        /// «Acepto y continúo» is on its way to the server.
        case aceptandoConsentimiento
        /// «Ahora no» was tapped: no upload until the person reopens and accepts the consent.
        case consentimientoPospuesto
        /// Nothing chosen. `message` explains a refused file or a rejected upload.
        case inicial(message: String?)
        case previsualizando
        /// A protected PDF: ask for the password (`incorrect` after a wrong attempt).
        case protegido(filename: String, incorrect: Bool)
        case errorPrevia(PreviewFailure)
        /// Screen 23: every row of the file is already in Mirach (`nuevas == 0`), so there is
        /// nothing to commit. `count` is the duplicates the server detected.
        case yaCargada(count: Int)
        case decidiendo(CartolaPreview)
        /// Reviewing the rows. The edits live in `edits`, not here.
        case revisando(CartolaPreview)
        case subiendo
        case errorImportacion(ImportFailure)
        case exito(ImportSummary)
    }

    enum PreviewFailure: Equatable {
        case noMovements
        /// 400 `PDF_ESCANEADO` (IMP-14, screen 21): no retry, only another file.
        case scannedPDF
        /// 400 `BANCO_NO_RECONOCIDO` (screen 22): no retry, only another file.
        case bankNotRecognized
        /// 400 `CARTOLA_TARJETA_NO_SOPORTADA` (IMP-02, screen 37): no retry, only another file.
        case creditCardStatement
        /// The server's own message for a bad file, unknown bank or bad structure.
        case rejected(message: String)
        case temporarilyUnavailable
        case accountProblem
        /// 403 `PLAN_PLUS_REQUERIDO`: the bank is outside the first banks of a free account (S15).
        /// The server's text, which may explain the limit. The file stays for another try (with Plus).
        case plusRequired(message: String)
        case connection
        case server
    }

    enum ImportFailure: Equatable {
        case temporarilyUnavailable
        /// Permanent: retrying cannot help.
        case accountProblem
        /// 403 `PLAN_PLUS_REQUERIDO` (S15): the same answer as the preview, nothing was saved.
        case plusRequired(message: String)
        case connection
        case server

        var isRetryable: Bool { self != .accountProblem }
    }

    struct ImportSummary: Equatable {
        let banco: String
        let totalTransacciones: Int
        let duplicadosOmitidos: Int
    }

    /// The user's categories, loaded on reaching `decidiendo`. The review needs them; "Subir
    /// tal cual" does not, so a failure here never blocks it.
    enum CatalogState: Equatable {
        case loading
        case loaded(CatalogoCategorias)
        case failed
    }

    private(set) var state: State = .preparando
    /// Grows by one with every finished import: lets the signed-in shell reload the Resumen.
    private(set) var importsCompleted = 0
    /// The id the API gave the last confirmed import (the «¿Te sirvió este resumen?» card is once
    /// per import). Survives `clear()`; `nil` until the first import of this launch.
    private(set) var lastImportedIngestaId: String?
    /// The banks of a free account, from `GET /api/plan`; `nil` while unknown and with Plus. It
    /// belongs to the account, so only the end of the session drops it.
    private(set) var freePlanBanks: PlanCuenta.Bancos?
    /// Suggested own-account transfers after an import (screen 25); 0 hides the entry. It never
    /// blocks the result: a failed call counts as none.
    private(set) var traspasosPendientes = 0

    private(set) var catalog: CatalogState = .loading
    /// What the person changed, `rowIndex` to `categoriaId`. Only touched rows are in here.
    private(set) var edits: [Int: String] = [:]
    /// A message above the review (a refused edit, a commit that bounced back), or `nil`.
    private(set) var reviewNotice: String?

    /// «Tu cartola de {banco} está lista»: set when a preview finishes while the upload tab is not
    /// the visible one; `nil` otherwise (IMP-10, screen 19).
    private(set) var readyNotice: String?
    private var isUploadTabVisible = true

    /// The signed-in shell tells whether the upload tab is the visible one. Showing it settles
    /// the notice: the person is already where the preview waits.
    func uploadTabVisibilityChanged(_ visible: Bool) {
        isUploadTabVisible = visible
        if visible { readyNotice = nil }
    }

    // MARK: create a category from a row

    /// Field-level messages of the "Crear categoría" form.
    struct CategoryFormErrors: Equatable {
        var name: String?
        var bucket: String?
        var pattern: String?
        /// A problem that belongs to no field (unknown code, connection).
        var general: String?
        var isEmpty: Bool { self == CategoryFormErrors() }
    }

    /// The repeated preview after creating a category.
    enum PreviewRefresh: Equatable {
        case idle
        case updating
        /// The category exists but the new preview could not load; "Reintentar" is offered.
        case failed(categoryName: String)
    }

    private(set) var isCreatingCategory = false
    private(set) var categoryFormErrors = CategoryFormErrors()
    /// Grows by one with every category created: the form closes when it changes.
    private(set) var createdCategoryCount = 0
    private(set) var previewRefresh: PreviewRefresh = .idle
    /// A neutral message above the review («X» applied to N more rows).
    private(set) var reviewInfo: String?

    /// Called when the form opens: clears the errors of a previous attempt.
    func resetCategoryForm() {
        categoryFormErrors = CategoryFormErrors()
    }

    /// "Crear" in the category form, for the row whose sheet it was opened from. On success the
    /// row takes the new category (an edit), the form closes (`createdCategoryCount` changes)
    /// and the preview is repeated with the same file and password so the new pattern can
    /// reclassify other rows. Manual edits are never touched by the repeat.
    func createCategory(_ new: NuevaCategoria, forRow rowIndex: Int) async {
        guard case .revisando(let current) = state, case .loaded(let categories) = catalog,
              previewRefresh != .updating, !isCreatingCategory,
              let row = current.filas.first(where: { $0.rowIndex == rowIndex }), row.isEditable
        else { return }
        isCreatingCategory = true
        categoryFormErrors = CategoryFormErrors()
        let mine = generation
        let category: CategoriaCatalogo
        do {
            category = try await api.crearCategoria(new)
        } catch {
            guard mine == generation else { return }
            isCreatingCategory = false
            if case APIError.sessionExpired = error {
                discard()
            } else {
                categoryFormErrors = Self.formErrors(for: error)
            }
            return
        }
        guard mine == generation else { return }
        isCreatingCategory = false
        // The category exists on the server now: usable at once, even if the refresh below fails.
        catalog = .loaded(CatalogoCategorias(categorias: categories.categorias + [category]))
        var next = edits
        next[rowIndex] = category.id
        if CartolaEdit.json(Self.sorted(next)).utf8.count <= CartolaEdit.maxJSONBytes {
            edits = next
            reviewNotice = nil
        } else {
            reviewNotice = Self.tooManyEditsMessage
        }
        reviewInfo = nil
        createdCategoryCount += 1
        await refreshPreview(category: category, fromRow: rowIndex, generation: mine)
    }

    /// "Reintentar" after the repeated preview failed.
    func retryPreviewRefresh() async {
        // Not while a creation is in flight: its own refresh would overlap this one.
        guard case .failed = previewRefresh, !isCreatingCategory, let pendingRefresh, case .revisando = state else {
            return
        }
        await refreshPreview(category: pendingRefresh.category, fromRow: pendingRefresh.row, generation: generation)
    }

    private func refreshPreview(category: CategoriaCatalogo, fromRow: Int, generation mine: Int) async {
        guard let file else { return }
        let (name, id) = (category.nombre, category.id)
        pendingRefresh = (category, fromRow)
        previewRefresh = .updating
        refreshSerial += 1
        let serial = refreshSerial
        // The names of the categories first, so rows resolve against the server's catalog; if it
        // cannot be read the local one (with the new category) stays.
        if let fresh = try? await api.categorias(), mine == generation, serial == refreshSerial {
            // A catalog read a moment after the creation should list it; if it does not (a stale
            // read), the category the server just confirmed is still offered.
            let listed = fresh.categoria(id: id) != nil
            catalog = .loaded(listed ? fresh : CatalogoCategorias(categorias: fresh.categorias + [category]))
        }
        guard mine == generation, serial == refreshSerial else { return }
        do {
            let result = try await api.previewIngesta(file: file, password: password)
            guard mine == generation, serial == refreshSerial, case .revisando(let before) = state else { return }
            let count = Self.newMatches(
                before: before.filas, after: result.filas, categoryID: id, fromRow: fromRow, edits: edits
            )
            preview = result
            state = .revisando(result)
            // Same file, same rows: an edit names a row that still exists (anything else drops).
            let editable = Set(result.filas.filter(\.isEditable).map(\.rowIndex))
            edits = edits.filter { editable.contains($0.key) }
            pendingRefresh = nil
            previewRefresh = .idle
            reviewInfo = Self.appliedMessage(name: name, count: count)
        } catch {
            guard mine == generation, serial == refreshSerial else { return }
            if case APIError.sessionExpired = error {
                discard()
            } else {
                previewRefresh = .failed(categoryName: name)
            }
        }
    }

    /// The catalog once it is loaded, `nil` while loading or after a failure.
    var loadedCatalog: CatalogoCategorias? {
        if case .loaded(let catalog) = catalog { catalog } else { nil }
    }

    /// The staged file, for the "Archivo elegido" line. `nil` when nothing is staged.
    var stagedFile: CartolaFile? { file }

    private let api: any MirachAPI
    private let staging: any CartolaStaging
    private var file: CartolaFile?
    private var password: String?
    private var preview: CartolaPreview?
    /// The last commit attempt, to retry it as it was.
    /// Set when a commit bounced because of the edits: the next catalog that loads drops the
    /// edits whose category it no longer has.
    /// Tags each repeated preview so a stale answer cannot overwrite a newer one.
    private var refreshSerial = 0
    private var pendingRefresh: (category: CategoriaCatalogo, row: Int)?
    private var pruneEditsPending = false
    /// A commit already bounced back to the review because of the edits: a second rejection
    /// is not about the edits.
    private var editsBounced = false
    private var lastCommit: (edits: [CartolaEdit], fromReview: Bool)?
    /// Bumped whenever the flow is reset so an answer to an old request is dropped.
    private var generation = 0

    init(api: any MirachAPI, staging: any CartolaStaging) {
        self.api = api
        self.staging = staging
        // No purge here: SwiftUI may build a throwaway view model while a live flow holds a
        // staged copy. Leftovers of a killed run are purged once at launch (`AppEnvironment`).
    }

    // MARK: consent (PRI-02)

    /// The flow opens: shows the consent first unless it is in force. A failed check lets the API
    /// decide (a 409 brings the consent back). Coming back to the initial screen checks again, so
    /// a consent revoked from "Perfil" (PRI-06) is asked for again; with a file in progress it
    /// does nothing.
    func start() async {
        let before = state
        switch before {
        case .preparando, .inicial: break
        default: return
        }
        let mine = generation
        let checked = (try? await api.consentimientos())?.cartolasVigente
        guard mine == generation, state == before else { return }
        if checked == false {
            state = .consentimiento(failed: false)
        } else if before == .preparando {
            state = .inicial(message: nil)
        }
    }

    /// «Acepto y continúo». A file waiting for the consent is previewed again with its password.
    func acceptConsent() async {
        guard case .consentimiento = state else { return }
        state = .aceptandoConsentimiento
        let mine = generation
        do {
            try await api.aceptarConsentimientoCartolas()
        } catch {
            guard mine == generation else { return }
            // An expired session has no message here: the relay is already moving to sign-in.
            if case APIError.sessionExpired = error {
                state = .consentimiento(failed: false)
            } else {
                state = .consentimiento(failed: true)
            }
            return
        }
        guard mine == generation else { return }
        if file != nil {
            await runPreview(generation: mine)
        } else {
            state = .inicial(message: nil)
        }
    }

    /// «Ahora no»: no upload until accepted. A file waiting for the consent is deleted.
    func declineConsent() {
        guard case .consentimiento = state else { return }
        clear()
        state = .consentimientoPospuesto
    }

    /// Reopens the consent after «Ahora no».
    func showConsent() {
        guard state == .consentimientoPospuesto else { return }
        state = .consentimiento(failed: false)
    }

    // MARK: actions

    /// Picked from the document picker (or from the UI-test hook). Validates and stages the
    /// file, then asks for the preview. Allowed where the person can choose another file.
    func chooseFile(_ source: URL) async {
        switch state {
        case .inicial, .protegido, .errorPrevia, .yaCargada: break
        default: return
        }
        clear()
        let mine = generation
        do {
            file = try staging.stage(source)
        } catch let problem as CartolaFileProblem {
            state = .inicial(message: Self.message(for: problem))
            return
        } catch {
            state = .inicial(message: Self.message(for: .unreadable))
            return
        }
        await runPreview(generation: mine)
    }

    /// "Reintentar" with a password from the `protegido` state.
    func submitPassword(_ text: String) async {
        guard case .protegido = state, !text.isEmpty else { return }
        password = text
        await runPreview(generation: generation)
    }

    /// "Reintentar" after a failed preview.
    func retryPreview() async {
        guard case .errorPrevia = state, file != nil else { return }
        await runPreview(generation: generation)
    }

    /// "Reintentar" for the catalog, from the decision or the review.
    func retryCatalog() async {
        switch state {
        case .decidiendo, .revisando: break
        default: return
        }
        guard catalog == .failed else { return }
        await loadCatalog(generation: generation)
    }

    /// The catalog was written elsewhere (a category created, renamed or deleted): read it again
    /// while a statement is being decided or reviewed, and drop the edits whose category is gone.
    func catalogDidChange() async {
        switch state {
        case .decidiendo, .revisando: break
        default: return
        }
        pruneEditsPending = true
        let mine = generation
        if let removed = await loadCatalog(generation: mine), removed > 0, mine == generation {
            reviewNotice = Self.staleEditsMessage
        }
    }

    /// "Revisar y editar". Needs the catalog: without it the rows cannot be named or edited.
    func startReview() {
        guard case .decidiendo(let preview) = state, case .loaded = catalog else { return }
        edits = [:]
        reviewNotice = nil
        state = .revisando(preview)
    }

    /// The person picked `categoriaId` for a row. Kept in memory until "Confirmar".
    /// Picking the category the server already suggested undoes the edit: the row goes back to
    /// being classified by the server, and the list of touched rows stays minimal.
    func choose(_ categoriaId: String, forRow rowIndex: Int) {
        guard case .revisando(let preview) = state, case .loaded(let categories) = catalog,
              previewRefresh != .updating,
              let row = preview.filas.first(where: { $0.rowIndex == rowIndex }), row.isEditable,
              categories.categoria(id: categoriaId) != nil
        else { return }
        var next = edits
        next[rowIndex] = row.sugerido?.categoriaId == categoriaId ? nil : categoriaId
        guard CartolaEdit.json(Self.sorted(next)).utf8.count <= CartolaEdit.maxJSONBytes else {
            reviewNotice = Self.tooManyEditsMessage
            return
        }
        edits = next
        reviewNotice = nil
    }

    /// "Confirmar": commits with only the rows the person touched.
    func confirm() async {
        guard case .revisando = state, case .loaded = catalog, previewRefresh != .updating else { return }
        await commit(edits: Self.sorted(edits), fromReview: true)
    }

    /// "Subir tal cual": commit with no edits.
    func uploadAsIs() async {
        guard case .decidiendo = state else { return }
        await commit(edits: [], fromReview: false)
    }

    /// "Reintentar" after a failed import: the same edits again.
    func retryImport() async {
        guard case .errorImportacion(let failure) = state, failure.isRetryable, let lastCommit else { return }
        await commit(edits: lastCommit.edits, fromReview: lastCommit.fromReview)
    }

    /// Whether the failed import came from the review, so the person can go back to it.
    var canReturnToReview: Bool {
        if case .errorImportacion = state, lastCommit?.fromReview == true { return true }
        return false
    }

    /// "Volver a revisar": the edits are still there.
    func backToReview() {
        guard canReturnToReview, let preview else { return }
        reviewNotice = nil
        state = .revisando(preview)
    }

    /// Discard, "Subir otra cartola" and "Empezar de nuevo" end here: back to the start with
    /// the file copy and the password gone. The confirmation dialog belongs to the view.
    func discard() {
        clear()
        state = .inicial(message: nil)
    }

    /// Sign-out, a 401 or account deletion: like `discard()`, and the next person's consent is
    /// checked again when the flow opens.
    func endSession() {
        clear()
        freePlanBanks = nil
        state = .preparando
    }

    /// Reads the plan to know the banks of the account. The flow never depends on it: a failed
    /// read keeps what was known and shows nothing.
    func refreshPlan() async {
        let mine = generation
        guard let plan = try? await api.plan(), mine == generation else { return }
        freePlanBanks = plan.bancos
    }

    /// Counts the suggested transfers (latest month) while the result is on screen, and again when
    /// screen 25 changed something. An answer that arrives after the flow moved on is dropped.
    func refreshTraspasos() async {
        guard case .exito = state else { return }
        let mine = generation
        let count = await TraspasosEntry.count(api: api, periodo: nil)
        guard mine == generation, case .exito = state else { return }
        traspasosPendientes = count
    }

    // MARK: internals

    private func runPreview(generation mine: Int) async {
        guard let file else { return }
        state = .previsualizando
        do {
            let result = try await api.previewIngesta(file: file, password: password)
            guard mine == generation else { return }
            if result.nuevas == 0, result.totalFilas > 0 {
                // Nothing to import: no decision, no commit. The copy is not needed any more.
                clear()
                state = .yaCargada(count: result.duplicados)
                return
            }
            preview = result
            state = .decidiendo(result)
            if !isUploadTabVisible { readyNotice = "Tu cartola de \(result.banco) está lista" }
            // The catalog arrives after the decision shows: "Subir tal cual" never waits for it.
            await loadCatalog(generation: mine)
        } catch {
            guard mine == generation else { return }
            failPreview(error, filename: file.filename)
        }
    }

    private func commit(edits: [CartolaEdit], fromReview: Bool) async {
        guard let file, let preview else { return }
        lastCommit = (edits, fromReview)
        readyNotice = nil
        state = .subiendo
        let mine = generation
        do {
            let result = try await api.commitIngesta(file: file, password: password, edits: edits)
            guard mine == generation else { return }
            // Done: the copy and the password are not needed any more.
            let summary = ImportSummary(
                banco: preview.banco,
                totalTransacciones: result.totalTransacciones,
                duplicadosOmitidos: result.duplicadosOmitidos
            )
            clear()
            lastImportedIngestaId = result.ingestaId
            importsCompleted += 1
            state = .exito(summary)
            // The import may have used one more bank; the result never waits on or fails with this.
            await refreshPlan()
            // The import result does not name a month: the API resolves the latest one.
            await refreshTraspasos()
        } catch {
            guard mine == generation else { return }
            await failImport(error, sentEdits: !edits.isEmpty)
        }
    }

    /// Loads the catalog. Returns how many edits the pending prune dropped, or `nil` when the
    /// load failed or the flow moved on.
    @discardableResult
    private func loadCatalog(generation mine: Int) async -> Int? {
        catalog = .loading
        do {
            let result = try await api.categorias()
            guard mine == generation else { return nil }
            catalog = .loaded(result)
            // An edit naming a category that no longer exists would be refused again. The prune
            // waits for a catalog that loads, whichever call (reload or "Reintentar") gets it.
            guard pruneEditsPending else { return 0 }
            let kept = edits.filter { result.categoria(id: $0.value) != nil }
            let removed = edits.count - kept.count
            edits = kept
            pruneEditsPending = false
            return removed
        } catch {
            guard mine == generation else { return nil }
            if case APIError.sessionExpired = error {
                discard()
            } else {
                catalog = .failed
            }
            return nil
        }
    }

    private static func sorted(_ edits: [Int: String]) -> [CartolaEdit] {
        edits.sorted { $0.key < $1.key }.map { CartolaEdit(rowIndex: $0.key, categoriaId: $0.value) }
    }

    private func failPreview(_ error: any Error, filename: String) {
        switch error {
        case APIError.sessionExpired:
            // The root view is already moving to sign-in; leave nothing behind.
            discard()
        case IngestaError.passwordRequired:
            password = nil
            state = .protegido(filename: filename, incorrect: false)
        case IngestaError.passwordIncorrect:
            password = nil
            state = .protegido(filename: filename, incorrect: true)
        case IngestaError.fileUnreadable:
            // Not retryable: drop the broken copy and the password, ask for the file again.
            discard()
            state = .inicial(message: Self.unreadableCopyMessage)
        case IngestaError.noMovements: state = .errorPrevia(.noMovements)
        case IngestaError.scannedPDF: state = .errorPrevia(.scannedPDF)
        case IngestaError.bankNotRecognized: state = .errorPrevia(.bankNotRecognized)
        case IngestaError.creditCardStatement: state = .errorPrevia(.creditCardStatement)
        case IngestaError.rejected(let message): state = .errorPrevia(.rejected(message: message))
        case IngestaError.catalogUnavailable: state = .errorPrevia(.temporarilyUnavailable)
        case IngestaError.catalogIncomplete: state = .errorPrevia(.accountProblem)
        // S15: a bank over the free plan's limit. The file stays, so «Reintentar» works once the account has Plus.
        case APIError.plusRequired(let message):
            state = .errorPrevia(.plusRequired(message: PlusRequired.uploadMessage(server: message)))
        // The file and password stay: once accepted, the same preview runs again.
        case IngestaError.consentRequired: state = .consentimiento(failed: false)
        case is URLError, is CancellationError: state = .errorPrevia(.connection)
        default: state = .errorPrevia(.server)
        }
    }

    private func failImport(_ error: any Error, sentEdits: Bool) async {
        switch error {
        case APIError.sessionExpired:
            discard()
        case IngestaError.rejected(let message) where sentEdits && !editsBounced:
            // The contract gives a 400 about `edits` the same shape as one about the file. This
            // file just previewed fine, so the edits are the likely cause (the catalog drifted):
            // reload the catalog and drop the edits it explains. If that explains nothing, the
            // 400 is about the file after all.
            guard let preview else { return }
            let mine = generation
            pruneEditsPending = true
            let removed = await loadCatalog(generation: mine)
            guard mine == generation else { return }
            if removed == 0 {
                rejectCommit(message)
                return
            }
            editsBounced = true
            reviewNotice = Self.badEditsMessage
            state = .revisando(preview)
        case IngestaError.rejected(let message):
            rejectCommit(message)
        case IngestaError.noMovements:
            clear()
            state = .inicial(message: Self.noMovementsMessage)
        case IngestaError.scannedPDF: rejectCommitWithoutRetry(.scannedPDF)
        case IngestaError.bankNotRecognized: rejectCommitWithoutRetry(.bankNotRecognized)
        case IngestaError.creditCardStatement: rejectCommitWithoutRetry(.creditCardStatement)
        case IngestaError.fileUnreadable:
            clear()
            state = .inicial(message: Self.unreadableCopyMessage)
        case IngestaError.catalogIncomplete: state = .errorImportacion(.accountProblem)
        // S15: nothing was saved; the file stays for a retry with Plus or a fresh start.
        case APIError.plusRequired(let message):
            state = .errorImportacion(.plusRequired(message: PlusRequired.uploadMessage(server: message)))
        // The file and password stay: once accepted, the preview runs again before any commit.
        case IngestaError.consentRequired: state = .consentimiento(failed: false)
        case IngestaError.catalogUnavailable: state = .errorImportacion(.temporarilyUnavailable)
        // A cancelled request (the app went to the background) is safe to retry: a failed
        // commit saves nothing.
        case is URLError, is CancellationError: state = .errorImportacion(.connection)
        default: state = .errorImportacion(.server)
        }
    }

    /// Same family as the preview's 400 (file, bank, structure): the server's message, back to
    /// the start.
    private func rejectCommit(_ message: String) {
        clear()
        state = .inicial(message: message)
    }

    /// The same screen as the preview's 400 with that code: the file is dropped, only another one helps.
    private func rejectCommitWithoutRetry(_ failure: PreviewFailure) {
        clear()
        state = .errorPrevia(failure)
    }

    /// Forgets the file, its copy on disk, the password and any pending answer.
    private func clear() {
        generation += 1
        traspasosPendientes = 0
        if let file { staging.discard(file) }
        file = nil
        password = nil
        preview = nil
        lastCommit = nil
        pruneEditsPending = false
        editsBounced = false
        pendingRefresh = nil
        previewRefresh = .idle
        reviewInfo = nil
        isCreatingCategory = false
        categoryFormErrors = CategoryFormErrors()
        catalog = .loading
        edits = [:]
        reviewNotice = nil
        readyNotice = nil
    }
}
