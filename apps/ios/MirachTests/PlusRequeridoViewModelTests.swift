import Foundation
import Testing
@testable import Mirach

/// What each screen says when the API answers 403 `PLAN_PLUS_REQUERIDO` (S9, S14, S15), and that
/// every other failure of the same code paths keeps its own words.
@MainActor
struct PlusRequeridoViewModelTests {
    private static let apiError = APIError.plusRequired(message: "Esta función es parte de Mirach Plus.")
    private static let text = "Esta función es parte de Mirach Plus."
    private let sept = Periodo("2026-09")!
    private let xlsx = URL(fileURLWithPath: "/picked/cartola.xlsx")

    private func make(_ api: FakeMirachAPI, _ staging: FakeCartolaStaging = FakeCartolaStaging()) async -> SubirCartolaViewModel {
        await SubirCartolaViewModel.opened(api: api, staging: staging)
    }

    // MARK: the shared words

    @Test func theMessageIsTheOneTheAPISends() {
        #expect(PlusRequired.message == "Esta función es parte de Mirach Plus.")
        #expect(PlanesAccess.linkTitle == "Ver planes")
    }

    @Test func theUploadShowsTheServersTextAndFallsBackToTheGenericOne() {
        #expect(PlusRequired.uploadMessage(server: "Tu plan gratis incluye 2 bancos.") == "Tu plan gratis incluye 2 bancos.")
        #expect(PlusRequired.uploadMessage(server: "  ") == PlusRequired.message)
        #expect(PlusRequired.uploadMessage(server: "") == PlusRequired.message)
    }

    // MARK: Resumen

    @Test func theResumenOfAMonthOutsideTheWindowIsPlusRequiredAndAnotherMonthStillLoads() async {
        let api = FakeMirachAPI(resumenResult: .failure(Self.apiError))
        let viewModel = ResumenViewModel(api: api)

        await viewModel.load()
        #expect(viewModel.state == .failed(.plusRequired))

        api.setResumenResult(.success(SampleData.mes("2026-09")))
        await viewModel.select(sept)
        #expect(viewModel.state == .loaded(SampleData.mes("2026-09")))
    }

    @Test func aGeneric403OfTheResumenIsStillAServerFailure() async {
        let viewModel = ResumenViewModel(api: FakeMirachAPI(resumenResult: .failure(APIError.badStatus(403))))

        await viewModel.load()

        #expect(viewModel.state == .failed(.server))
    }

    // MARK: Ingresos

    @Test func theIngresosOfAMonthOutsideTheWindowArePlusRequired() async {
        let api = FakeMirachAPI()
        api.setIngresosResults([.failure(Self.apiError)])
        let viewModel = IngresosViewModel(api: api, periodo: sept)

        await viewModel.load()

        #expect(viewModel.state == .failed(.plusRequired))
    }

    @Test func aGeneric403OfTheIngresosIsStillAServerFailure() async {
        let api = FakeMirachAPI()
        api.setIngresosResults([.failure(APIError.badStatus(403))])
        let viewModel = IngresosViewModel(api: api, periodo: sept)

        await viewModel.load()

        #expect(viewModel.state == .failed(.server))
    }

    // MARK: Detalle de bucket and Movimientos

    @Test func theBucketDetailOfAMonthOutsideTheWindowIsPlusRequiredWithItsMessage() async {
        let api = FakeMirachAPI()
        api.setDetalleResults([.failure(Self.apiError)])
        let viewModel = DetalleBucketViewModel(api: api, bucket: .deseos, periodo: sept, onReclassified: {})

        await viewModel.load()

        #expect(viewModel.state == .failed(.plusRequired))
        #expect(DetalleBucketPresentation.failureMessage(.plusRequired) == PlusRequired.message)
    }

    @Test func aGeneric403OfTheBucketDetailIsStillAServerFailure() async {
        let api = FakeMirachAPI()
        api.setDetalleResults([.failure(APIError.badStatus(403))])
        let viewModel = DetalleBucketViewModel(api: api, bucket: .deseos, periodo: sept, onReclassified: {})

        await viewModel.load()

        #expect(viewModel.state == .failed(.server))
    }

    @Test func theMovimientosTabIsPlusRequiredWhenAPaneIs() async {
        let api = FakeMirachAPI(periodosResult: .success([sept]))
        api.setDetalleResults([.failure(Self.apiError)])
        let viewModel = MovimientosViewModel(api: api, onChanged: {})

        await viewModel.load()

        #expect(viewModel.state == .failed(.plusRequired))
    }

    @Test func aMoveRefusedAsPlusRequiredSaysSoInTheSheetAndKeepsTheSelection() async {
        let api = FakeMirachAPI()
        api.setReclasificarResults([.failure(Self.apiError)])
        let viewModel = DetalleBucketViewModel(api: api, bucket: .deseos, periodo: sept, onReclassified: {})
        await viewModel.load()
        let movement = SampleData.deseosDetalle.grupos[0].transacciones[0]
        await viewModel.beginReclassify(movement)
        await viewModel.choose(categoryId: SampleData.Cat.desconocidoDeseos)

        await viewModel.save()

        #expect(viewModel.sheetNotice == PlusRequired.message)
        #expect(viewModel.sheetMovement == movement)
        #expect(viewModel.selection != nil)
        #expect(viewModel.reclassifyingId == nil)
    }

    @Test func aMoveThatFailsOtherwiseKeepsItsOwnMessage() async {
        let api = FakeMirachAPI()
        api.setReclasificarResults([.failure(APIError.badStatus(403))])
        let viewModel = DetalleBucketViewModel(api: api, bucket: .deseos, periodo: sept, onReclassified: {})
        await viewModel.load()
        await viewModel.beginReclassify(SampleData.deseosDetalle.grupos[0].transacciones[0])
        await viewModel.choose(categoryId: SampleData.Cat.desconocidoDeseos)

        await viewModel.save()

        #expect(viewModel.sheetNotice == "No pudimos mover el movimiento. Inténtalo de nuevo.")
    }

    // MARK: creating a category (the form is shared by Categorías, the bucket sheet and the review)

    @Test func theCategoryFormSaysPlusRequiredAndKeepsTheOtherErrorsIntact() {
        let plus = SubirCartolaViewModel.formErrors(for: Self.apiError)
        #expect(plus.general == PlusRequired.message)
        #expect(plus.name == nil && plus.bucket == nil && plus.pattern == nil)

        #expect(SubirCartolaViewModel.formErrors(for: APIError.badStatus(403)).general == "No pudimos crear la categoría. Inténtalo de nuevo.")
        #expect(SubirCartolaViewModel.formErrors(for: CategoriaError.duplicateName).name == "Ya tienes una categoría con ese nombre")
    }

    @Test func creatingACategoryWithoutPlusKeepsTheFormOpenWithTheMessage() async {
        let api = FakeMirachAPI()
        api.setCrearCategoriaResults([.failure(Self.apiError)])
        let viewModel = CategoriasViewModel(api: api, onChange: {})
        await viewModel.load()

        await viewModel.create(NuevaCategoria(nombre: "Ropa", bucket: .deseos, patron: nil))

        #expect(viewModel.formErrors.general == PlusRequired.message)
        #expect(viewModel.createdCount == 0)
        #expect(!viewModel.isCreating)
    }

    @Test func creatingACategoryFromTheBucketSheetWithoutPlusShowsTheMessageInTheForm() async {
        let api = FakeMirachAPI()
        api.setCrearCategoriaResults([.failure(Self.apiError)])
        let viewModel = DetalleBucketViewModel(api: api, bucket: .deseos, periodo: sept, onReclassified: {})
        await viewModel.load()
        await viewModel.beginReclassify(SampleData.deseosDetalle.grupos[0].transacciones[0])

        await viewModel.createCategory(NuevaCategoria(nombre: "Ropa", bucket: .deseos, patron: nil))

        #expect(viewModel.categoryFormErrors.general == PlusRequired.message)
        #expect(viewModel.createdCategoryCount == 0)
    }

    // MARK: Detalle de categoría

    private let category = CategoriaCatalogo(
        id: "cat-super", nombre: "Supermercado", bucket: .necesidades, icono: "shopping-cart",
        transaccionesCount: 12, patrones: [PatronCategoria(id: "p-1", patron: "LIDER", matchType: .contains)]
    )

    private func loadedDetail(_ api: FakeMirachAPI) async -> DetalleCategoriaViewModel {
        api.setCategoriasResults([.success(CatalogoCategorias(categorias: [category]))])
        let viewModel = DetalleCategoriaViewModel(
            api: api, categoriaId: "cat-super", onChange: {}, onDeleted: { _ in }, previewDelay: .zero
        )
        await viewModel.load()
        return viewModel
    }

    @Test func editingACategoryWithoutPlusSaysSoAndDoesNotProtectTheScreen() async {
        let api = FakeMirachAPI()
        let viewModel = await loadedDetail(api)
        api.setActualizarCategoriaResults([.failure(Self.apiError)])
        viewModel.draftNombre = "Otra"

        await viewModel.save()

        #expect(viewModel.fieldErrors.general == PlusRequired.message)
        #expect(!viewModel.isProtected)
        #expect(viewModel.draftNombre == "Otra")
    }

    @Test func deletingACategoryWithoutPlusSaysSoAndKeepsTheCategory() async {
        let api = FakeMirachAPI()
        let viewModel = await loadedDetail(api)
        api.setEliminarCategoriaResults([.failure(Self.apiError)])
        viewModel.requestDeletion()

        await viewModel.confirmDeletion()

        #expect(viewModel.notice == PlusRequired.message)
        #expect(!viewModel.isGone)
        #expect(!viewModel.isProtected)
    }

    @Test func aPatternWithoutPlusSaysSoInTheSheet() async {
        let api = FakeMirachAPI()
        let viewModel = await loadedDetail(api)
        api.setCrearPatronResults([.failure(Self.apiError)])
        viewModel.beginAddPattern()

        await viewModel.savePattern(text: "JUMBO")

        #expect(viewModel.patternErrors.general == PlusRequired.message)
        #expect(viewModel.patternSheet == .adding)
    }

    @Test func deletingAPatternWithoutPlusSaysSoAndKeepsIt() async {
        let api = FakeMirachAPI()
        let viewModel = await loadedDetail(api)
        api.setEliminarPatronResults([.failure(Self.apiError)])
        viewModel.requestPatternDeletion(category.patrones[0])

        await viewModel.confirmPatternDeletion()

        #expect(viewModel.notice == PlusRequired.message)
        #expect(viewModel.category?.patrones.map(\.id) == ["p-1"])
    }

    @Test func aProtectedCategoryStillGetsItsOwnMessageAndOtherFailuresKeepTheirs() {
        #expect(DetalleCategoriaPresentation.categoryErrors(for: CategoriaError.isInternal).general
            == DetalleCategoriaPresentation.protectedMessage)
        #expect(DetalleCategoriaPresentation.categoryErrors(for: APIError.badStatus(403)).general
            == "No pudimos guardar los cambios. Inténtalo de nuevo.")
        #expect(DetalleCategoriaPresentation.patternErrors(for: PatronError.rejected(message: "Sin patrones.")).general
            == "Sin patrones.")
        #expect(DetalleCategoriaPresentation.deleteFailure(APIError.badStatus(403), what: "el patrón")
            == "No pudimos eliminar el patrón. Inténtalo de nuevo.")
    }

    // MARK: Perfil de porcentajes

    @Test func savingAProfileThatNeedsPlusSaysSoAndKeepsTheSelection() async {
        let api = FakeMirachAPI()
        api.setPerfilPresupuestoResults([.success(.predefinido(.p50_30_20))])
        api.setGuardarPerfilPresupuestoResults([.failure(Self.apiError)])
        let viewModel = PerfilPresupuestoViewModel(api: api)
        await viewModel.load()
        viewModel.select(.p80_10_10)

        await viewModel.save()

        #expect(viewModel.saveState == .failed(.plusRequired))
        #expect(viewModel.saveFailureMessage == PlusRequired.message)
        #expect(viewModel.selection == .p80_10_10)
    }

    // MARK: statement upload (S15)

    @Test func aBankOverTheLimitOnPreviewShowsTheServersTextAndLeavesAWayOut() async {
        let api = FakeMirachAPI()
        api.setPreviewResults([.failure(APIError.plusRequired(message: "Tu plan gratis incluye solo los 2 primeros bancos."))])
        let staging = FakeCartolaStaging()
        let viewModel = await make(api, staging)

        await viewModel.chooseFile(xlsx)

        #expect(viewModel.state == .errorPrevia(.plusRequired(message: "Tu plan gratis incluye solo los 2 primeros bancos.")))
        if case .errorPrevia(let failure) = viewModel.state {
            #expect(failure.message == "Tu plan gratis incluye solo los 2 primeros bancos.")
        }
        #expect(staging.discarded.isEmpty, "the file stays for «Reintentar»")
        // Once the account has Plus, «Reintentar» reads the same file again.
        api.setPreviewResults([.success(SampleData.preview)])
        await viewModel.retryPreview()
        #expect(api.previewCalls.count == 2)
        #expect(api.previewCalls[0] == api.previewCalls[1])
        if case .decidiendo = viewModel.state {} else { Issue.record("expected the decision, got \(viewModel.state)") }
    }

    @Test func aBankOverTheLimitWithoutATextOnPreviewShowsTheGenericPlusMessage() async {
        let api = FakeMirachAPI()
        api.setPreviewResults([.failure(APIError.plusRequired(message: ""))])
        let viewModel = await make(api)

        await viewModel.chooseFile(xlsx)

        #expect(viewModel.state == .errorPrevia(.plusRequired(message: PlusRequired.message)))
    }

    @Test func aBankOverTheLimitOnPreviewCanBeLeftByChoosingAnotherFile() async {
        let api = FakeMirachAPI()
        api.setPreviewResults([.failure(Self.apiError)])
        let staging = FakeCartolaStaging()
        let viewModel = await make(api, staging)
        await viewModel.chooseFile(xlsx)

        viewModel.discard()

        #expect(viewModel.state == .inicial(message: nil))
        #expect(staging.discarded.count == 1, "the copy is deleted when the person leaves")
    }

    @Test func aBankOverTheLimitOnCommitKeepsTheFileAndOffersRetryAndAFreshStart() async {
        let api = FakeMirachAPI()
        api.setCommitResults([.failure(APIError.plusRequired(message: "Texto del servidor."))])
        let staging = FakeCartolaStaging()
        let viewModel = await make(api, staging)
        await viewModel.chooseFile(xlsx)

        await viewModel.uploadAsIs()

        #expect(viewModel.state == .errorImportacion(.plusRequired(message: "Texto del servidor.")))
        #expect(SubirCartolaViewModel.ImportFailure.plusRequired(message: "x").isRetryable)
        #expect(SubirCartolaViewModel.ImportFailure.plusRequired(message: "Texto del servidor.").message == "Texto del servidor.")
        #expect(staging.discarded.isEmpty)
        #expect(viewModel.importsCompleted == 0)

        api.setCommitResults([.success(SampleData.commit)])
        await viewModel.retryImport()
        #expect(api.commitCalls.count == 2)
        #expect(viewModel.importsCompleted == 1)
    }

    @Test func aGeneric403OnPreviewAndCommitKeepsTheServerFailure() async {
        let api = FakeMirachAPI()
        api.setPreviewResults([.failure(APIError.badStatus(403))])
        let viewModel = await make(api)
        await viewModel.chooseFile(xlsx)
        #expect(viewModel.state == .errorPrevia(.server))

        let other = FakeMirachAPI()
        other.setCommitResults([.failure(APIError.badStatus(403))])
        let second = await make(other)
        await second.chooseFile(xlsx)
        await second.uploadAsIs()
        #expect(second.state == .errorImportacion(.server))
    }

    // MARK: the session keeps its place

    @Test func anExpiredSessionStillShowsNothingInEveryScreen() async {
        let resumen = ResumenViewModel(api: FakeMirachAPI(resumenResult: .failure(APIError.sessionExpired)))
        await resumen.load()
        #expect(resumen.state == .loading)

        let api = FakeMirachAPI()
        api.setPreviewResults([.failure(APIError.sessionExpired)])
        let subir = await make(api)
        await subir.chooseFile(xlsx)
        #expect(subir.state == .inicial(message: nil))
    }
}
