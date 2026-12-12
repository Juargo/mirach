import Foundation
import Testing
@testable import Mirach

@MainActor
struct RegistroManualViewModelTests {
    nonisolated private static let utc: Calendar = {
        var calendar = Calendar(identifier: .gregorian)
        calendar.timeZone = TimeZone(identifier: "UTC")!
        return calendar
    }()

    /// 2026-12-11, midday: the «today» of every test.
    nonisolated private static let today = utc.date(from: DateComponents(year: 2026, month: 12, day: 11, hour: 12))!

    private func day(_ year: Int, _ month: Int, _ day: Int) -> Date {
        Self.utc.date(from: DateComponents(year: year, month: month, day: day, hour: 9))!
    }

    private final class Saved: @unchecked Sendable {
        var announcements: [String] = []
    }

    private func make(_ api: FakeMirachAPI = FakeMirachAPI(), saved: Saved = Saved()) -> RegistroManualViewModel {
        RegistroManualViewModel(
            api: api, calendar: Self.utc, now: { Self.today }, onSaved: { saved.announcements.append($0) }
        )
    }

    /// A complete expense in Restaurantes (Deseos): ready for the summary.
    private func fillExpense(_ viewModel: RegistroManualViewModel) async {
        await viewModel.loadCatalog()
        viewModel.tipo = .gasto
        viewModel.setMonto("1.500")
        viewModel.descripcion = "Pan"
        viewModel.fecha = day(2026, 12, 10)
        viewModel.choose(categoryId: SampleData.Cat.restaurantes)
    }

    private func fillIncome(_ viewModel: RegistroManualViewModel) {
        viewModel.tipo = .ingreso
        viewModel.setMonto("1200000")
        viewModel.descripcion = "Sueldo"
        viewModel.fecha = day(2026, 12, 1)
    }

    // MARK: form

    @Test func startsAsAnExpenseOfTodayWithNothingTyped() {
        let viewModel = make()

        #expect(viewModel.tipo == .gasto)
        #expect(viewModel.step == .formulario)
        #expect(viewModel.montoText == "")
        #expect(viewModel.descripcion == "")
        #expect(Self.utc.isDate(viewModel.fecha, inSameDayAs: Self.today))
        #expect(Self.utc.isDate(viewModel.latestDate, inSameDayAs: Self.today))
    }

    @Test func theAmountIsShownGroupedAndKeepsOnlyDigits() {
        let viewModel = make()

        viewModel.setMonto("$1500,5 abc")

        #expect(viewModel.montoText == "15.005")
        #expect(viewModel.monto == 15_005)
    }

    @Test func theCatalogIsReadOnceForTheCategoryOfAnExpense() async {
        let api = FakeMirachAPI()
        let viewModel = make(api)

        await viewModel.loadCatalog()
        await viewModel.loadCatalog()

        #expect(viewModel.catalog == .loaded(SampleData.catalog))
        #expect(api.categoriasCalls == 1)
    }

    @Test func aFailedCatalogCanBeReadAgain() async {
        let api = FakeMirachAPI()
        api.setCategoriasResults([.failure(URLError(.notConnectedToInternet)), .success(SampleData.catalog)])
        let viewModel = make(api)

        await viewModel.loadCatalog()
        #expect(viewModel.catalog == .failed)

        await viewModel.loadCatalog()
        #expect(viewModel.catalog == .loaded(SampleData.catalog))
    }

    @Test func emptyRequiredFieldsMarkEachFieldAndStayOnTheForm() async {
        let api = FakeMirachAPI()
        let viewModel = make(api)
        await viewModel.loadCatalog()

        viewModel.review()

        #expect(viewModel.step == .formulario)
        #expect(Set(viewModel.fieldErrors.keys) == [.monto, .descripcion, .categoria])
        #expect(api.registrarCalls.isEmpty)
    }

    @Test func aBlankDescriptionIsNotAcceptedAndAnIncomeNeedsNoCategory() {
        let viewModel = make()
        fillIncome(viewModel)
        viewModel.descripcion = "   "

        viewModel.review()

        #expect(Set(viewModel.fieldErrors.keys) == [.descripcion])
    }

    @Test func aFutureDateIsMarkedBeforeAnyRequest() async {
        let api = FakeMirachAPI()
        let viewModel = make(api)
        await fillExpense(viewModel)
        viewModel.fecha = day(2026, 12, 12)

        viewModel.review()

        #expect(Set(viewModel.fieldErrors.keys) == [.fecha])
        #expect(viewModel.step == .formulario)
        #expect(api.registrarCalls.isEmpty)
    }

    @Test func todayIsAcceptedAsTheDate() async {
        let viewModel = make()
        await fillExpense(viewModel)
        viewModel.fecha = Self.today

        viewModel.review()

        #expect(viewModel.fieldErrors.isEmpty)
        #expect(viewModel.step == .resumen)
    }

    @Test func fixingAFieldClearsItsMarkOnly() async {
        let viewModel = make()
        await viewModel.loadCatalog()
        viewModel.review()

        viewModel.setMonto("100")

        #expect(Set(viewModel.fieldErrors.keys) == [.descripcion, .categoria])
        viewModel.descripcion = "Pan"
        #expect(Set(viewModel.fieldErrors.keys) == [.categoria])
        viewModel.choose(categoryId: SampleData.Cat.restaurantes)
        #expect(viewModel.fieldErrors.isEmpty)
    }

    @Test func anExpenseWithoutACatalogCannotPickACategory() async {
        let api = FakeMirachAPI()
        api.setCategoriasResults([.failure(URLError(.notConnectedToInternet))])
        let viewModel = make(api)
        await viewModel.loadCatalog()
        viewModel.setMonto("100")
        viewModel.descripcion = "Pan"

        viewModel.review()

        #expect(viewModel.step == .formulario)
        #expect(viewModel.fieldErrors[.categoria] != nil)
    }

    // MARK: summary (S4)

    @Test func theSummaryComesBeforeAnyRequest() async {
        let api = FakeMirachAPI()
        let viewModel = make(api)
        await fillExpense(viewModel)

        viewModel.review()

        #expect(viewModel.step == .resumen)
        #expect(api.registrarCalls.isEmpty)
    }

    @Test func goingBackFromTheSummaryKeepsEverythingTyped() async {
        let viewModel = make()
        await fillExpense(viewModel)
        viewModel.review()

        viewModel.edit()

        #expect(viewModel.step == .formulario)
        #expect(viewModel.montoText == "1.500")
        #expect(viewModel.descripcion == "Pan")
        #expect(viewModel.categoria?.id == SampleData.Cat.restaurantes)
    }

    // MARK: saving (S3, S4, S6)

    @Test func confirmingSendsTheExpenseWithTheBucketOfItsCategory() async {
        let api = FakeMirachAPI()
        let saved = Saved()
        let viewModel = make(api, saved: saved)
        await fillExpense(viewModel)
        viewModel.descripcion = "  Pan  "
        viewModel.review()

        await viewModel.confirm()

        #expect(api.registrarCalls == [MovimientoManualNuevo(
            clase: .gasto(bucket: .deseos, categoriaId: SampleData.Cat.restaurantes),
            fecha: "2026-12-10", descripcion: "Pan", monto: 1500
        )])
        #expect(saved.announcements == ["Movimiento guardado"])
        #expect(viewModel.isSaving == false)
        #expect(viewModel.notice == nil)
    }

    @Test func anIncomeIsSentWithNoCategoryEvenIfOneWasPickedBefore() async {
        let api = FakeMirachAPI()
        let viewModel = make(api)
        await fillExpense(viewModel)
        fillIncome(viewModel)
        viewModel.review()

        await viewModel.confirm()

        #expect(api.registrarCalls == [MovimientoManualNuevo(
            clase: .ingreso, fecha: "2026-12-01", descripcion: "Sueldo", monto: 1_200_000
        )])
    }

    @Test func confirmingFromTheFormWithoutTheSummaryDoesNothing() async {
        let api = FakeMirachAPI()
        let saved = Saved()
        let viewModel = make(api, saved: saved)
        await fillExpense(viewModel)

        await viewModel.confirm()

        #expect(api.registrarCalls.isEmpty)
        #expect(saved.announcements.isEmpty)
    }

    @Test func aSecondConfirmWhileTheFirstRunsSendsNothingMore() async {
        let api = FakeMirachAPI()
        let gate = Gate()
        api.registrarGate = gate
        let saved = Saved()
        let viewModel = make(api, saved: saved)
        await fillExpense(viewModel)
        viewModel.review()

        let first = Task { await viewModel.confirm() }
        await gate.waitUntilWaiting()
        #expect(viewModel.isSaving)
        await viewModel.confirm()
        await gate.open()
        await first.value

        #expect(api.registrarCalls.count == 1)
        #expect(saved.announcements == ["Movimiento guardado"])
        #expect(viewModel.isSaving == false)
    }

    // MARK: 400 (S5)

    @Test(arguments: [
        ("FECHA_FUTURA", RegistroManualViewModel.Field.fecha),
        ("DESCRIPCION_VACIA", .descripcion),
        ("DESCRIPCION_LARGA", .descripcion),
        ("MONTO_INVALIDO", .monto),
        ("MONTO_OVERFLOW", .monto),
        ("MONTO_NEGATIVO", .monto),
        ("SIN_MONTOS", .monto),
        ("CATEGORIA_FUERA_DE_CATALOGO", .categoria),
        ("BUCKET_CATEGORIA_NO_CONCUERDA", .categoria),
    ])
    func eachCodeMarksItsFieldAndKeepsWhatWasTyped(code: String, field: RegistroManualViewModel.Field) async {
        let api = FakeMirachAPI()
        api.setRegistrarResults([.failure(MovimientoManualError.rejected(code: code, message: "texto del servidor"))])
        let saved = Saved()
        let viewModel = make(api, saved: saved)
        await fillExpense(viewModel)
        viewModel.review()

        await viewModel.confirm()

        #expect(Set(viewModel.fieldErrors.keys) == [field])
        #expect(viewModel.step == .formulario)
        #expect(viewModel.notice == nil)
        #expect(viewModel.isSaving == false)
        #expect(viewModel.montoText == "1.500")
        #expect(viewModel.descripcion == "Pan")
        #expect(viewModel.fecha == day(2026, 12, 10))
        #expect(saved.announcements.isEmpty)
    }

    @Test func aFutureDateAnswerMarksTheDateWithTheMessageOfThatScreen() async {
        let api = FakeMirachAPI()
        api.setRegistrarResults([.failure(MovimientoManualError.rejected(code: "FECHA_FUTURA", message: "x"))])
        let viewModel = make(api)
        await fillExpense(viewModel)
        viewModel.review()

        await viewModel.confirm()

        #expect(viewModel.fieldErrors[.fecha] == "La fecha no puede ser futura.")
    }

    @Test func aCategoryCodeReadsTheCatalogAgainAndDropsAPickThatIsGone() async {
        let api = FakeMirachAPI()
        api.setRegistrarResults([.failure(MovimientoManualError.rejected(code: "CATEGORIA_FUERA_DE_CATALOGO", message: "x"))])
        let viewModel = make(api)
        await fillExpense(viewModel)
        api.setCategoriasResults([.success(CatalogoCategorias(categorias: []))])
        viewModel.review()

        await viewModel.confirm()

        #expect(api.categoriasCalls == 2)
        #expect(viewModel.categoria == nil)
        #expect(viewModel.fieldErrors[.categoria] != nil)
    }

    @Test(arguments: ["BODY_INVALIDO", "ALGO_NUEVO"])
    func aBodyErrorOrAnUnknownCodeIsAGenericMessageWithNoFieldMarked(code: String) async {
        let api = FakeMirachAPI()
        api.setRegistrarResults([.failure(MovimientoManualError.rejected(code: code, message: "x"))])
        let viewModel = make(api)
        await fillExpense(viewModel)
        viewModel.review()

        await viewModel.confirm()

        #expect(viewModel.fieldErrors.isEmpty)
        #expect(viewModel.notice == "No pudimos guardar el movimiento. Inténtalo de nuevo.")
        #expect(viewModel.montoText == "1.500")
    }

    // MARK: other failures (S5)

    @Test func thePlusMessageIsTheExistingOneAndOffersThePlans() async {
        let api = FakeMirachAPI()
        api.setRegistrarResults([.failure(APIError.plusRequired(message: "otro texto"))])
        let viewModel = make(api)
        await fillExpense(viewModel)
        viewModel.review()

        await viewModel.confirm()

        #expect(viewModel.notice == PlusRequired.message)
        #expect(viewModel.step == .resumen)
        #expect(viewModel.isSaving == false)
    }

    @Test func aConnectionFailureKeepsTheSummaryAndAllowsTryingAgain() async {
        let api = FakeMirachAPI()
        api.setRegistrarResults([.failure(URLError(.notConnectedToInternet)), .success("m-1")])
        let saved = Saved()
        let viewModel = make(api, saved: saved)
        await fillExpense(viewModel)
        viewModel.review()

        await viewModel.confirm()
        #expect(viewModel.notice == "No pudimos guardar el movimiento. Revisa tu conexión e inténtalo de nuevo.")
        #expect(viewModel.step == .resumen)
        #expect(saved.announcements.isEmpty)

        await viewModel.confirm()
        #expect(saved.announcements == ["Movimiento guardado"])
        #expect(viewModel.notice == nil)
    }

    @Test func anyOtherFailureIsTheGenericMessage() async {
        let api = FakeMirachAPI()
        api.setRegistrarResults([.failure(APIError.badStatus(500))])
        let viewModel = make(api)
        await fillExpense(viewModel)
        viewModel.review()

        await viewModel.confirm()

        #expect(viewModel.notice == "No pudimos guardar el movimiento. Inténtalo de nuevo.")
    }

    @Test func anExpiredSessionShowsNothingHere() async {
        let api = FakeMirachAPI()
        api.setRegistrarResults([.failure(APIError.sessionExpired)])
        let saved = Saved()
        let viewModel = make(api, saved: saved)
        await fillExpense(viewModel)
        viewModel.review()

        await viewModel.confirm()

        #expect(viewModel.notice == nil)
        #expect(viewModel.fieldErrors.isEmpty)
        #expect(viewModel.isSaving == false)
        #expect(saved.announcements.isEmpty)
    }
}
