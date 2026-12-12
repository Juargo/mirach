import Foundation
import Testing
@testable import Mirach

@MainActor
struct AjustePresupuestoViewModelTests {
    private final class Counter: @unchecked Sendable {
        var saved = 0
    }

    private static func actual(dia: Int = 1, ingreso: Int? = 1_200_000) -> PresupuestoActual {
        PresupuestoActual(
            perfil: .predefinido(.p50_30_20), metas: .init(necesidades: 5000, deseos: 3000, ahorro: 2000),
            diaCorte: dia, ingresoDeclarado: ingreso
        )
    }

    private func makeRig(
        _ ajuste: AjustePresupuestoViewModel.Ajuste,
        stored: Result<PresupuestoActual, any Error> = .success(AjustePresupuestoViewModelTests.actual())
    ) -> (api: FakeMirachAPI, viewModel: AjustePresupuestoViewModel, counter: Counter) {
        let api = FakeMirachAPI()
        api.setPresupuestoActualResults([stored])
        let counter = Counter()
        let viewModel = AjustePresupuestoViewModel(ajuste: ajuste, api: api, onSaved: { counter.saved += 1 })
        return (api, viewModel, counter)
    }

    // MARK: load

    @Test func loadsTheCurrentIncomeGrouped() async {
        let rig = makeRig(.ingreso)
        #expect(rig.viewModel.loadState == .loading)

        await rig.viewModel.load()

        #expect(rig.viewModel.loadState == .loaded)
        #expect(rig.viewModel.incomeText == "1.200.000")
        #expect(rig.viewModel.income == 1_200_000)
        #expect(rig.viewModel.canSave == false, "no changes yet")
    }

    @Test func anUndeclaredIncomeLoadsEmptyAndCannotBeSaved() async {
        let rig = makeRig(.ingreso, stored: .success(Self.actual(ingreso: nil)))
        await rig.viewModel.load()

        #expect(rig.viewModel.incomeText.isEmpty)
        #expect(rig.viewModel.canSave == false)
        rig.viewModel.setIncomeText("0")
        #expect(rig.viewModel.canSave == false, "an income must be positive")
    }

    @Test func loadsTheCurrentDay() async {
        let rig = makeRig(.diaCorte, stored: .success(Self.actual(dia: 25)))
        await rig.viewModel.load()

        #expect(rig.viewModel.diaCorte == 25)
        #expect(rig.viewModel.canSave == false)
        #expect(AjustePresupuestoViewModel.dias == Array(1...28))
    }

    @Test func loadFailuresAreClassifiedAndRetryWorks() async {
        let rig = makeRig(.ingreso, stored: .failure(URLError(.notConnectedToInternet)))
        await rig.viewModel.load()
        #expect(rig.viewModel.loadState == .failed(.connection))

        rig.api.setPresupuestoActualResults([.failure(APIError.badStatus(503))])
        await rig.viewModel.load()
        #expect(rig.viewModel.loadState == .failed(.server))

        rig.api.setPresupuestoActualResults([.success(Self.actual())])
        await rig.viewModel.load()
        #expect(rig.viewModel.loadState == .loaded)
    }

    @Test func anExpiredSessionOnLoadLeavesItLoadingWithoutAMessage() async {
        let rig = makeRig(.diaCorte, stored: .failure(APIError.sessionExpired))
        await rig.viewModel.load()
        #expect(rig.viewModel.loadState == .loading)
    }

    // MARK: enablement

    @Test func guardarFollowsTheDifferenceWithTheStoredValue() async {
        let income = makeRig(.ingreso)
        await income.viewModel.load()
        income.viewModel.setIncomeText("1500000")
        #expect(income.viewModel.incomeText == "1.500.000")
        #expect(income.viewModel.canSave == true)
        income.viewModel.setIncomeText("1200000")
        #expect(income.viewModel.canSave == false)

        let day = makeRig(.diaCorte)
        await day.viewModel.load()
        day.viewModel.selectDia(25)
        #expect(day.viewModel.canSave == true)
        day.viewModel.selectDia(1)
        #expect(day.viewModel.canSave == false)
        day.viewModel.selectDia(40)
        #expect(day.viewModel.diaCorte == 1, "only 1 to 28")
    }

    @Test func guardarIsDisabledWhileSavingAndInputIsLocked() async {
        let rig = makeRig(.ingreso)
        await rig.viewModel.load()
        rig.viewModel.setIncomeText("900000")
        let gate = Gate()
        rig.api.perfilPresupuestoGate = gate

        let saving = Task { await rig.viewModel.save() }
        await gate.waitUntilWaiting()

        #expect(rig.viewModel.saveState == .saving)
        #expect(rig.viewModel.canSave == false)
        rig.viewModel.setIncomeText("1")
        #expect(rig.viewModel.income == 900_000)

        await gate.open()
        await saving.value
        #expect(rig.api.guardarAjusteCalls == [.ingreso(900_000)], "a second tap cannot send a second request")
    }

    // MARK: save

    @Test func savingTheIncomeSendsItAndReportsSuccessOnce() async {
        let rig = makeRig(.ingreso)
        await rig.viewModel.load()
        rig.viewModel.setIncomeText("$ 1.500.000")
        rig.api.setGuardarAjusteResults([.success(Self.actual(ingreso: 1_500_000))])

        await rig.viewModel.save()

        #expect(rig.api.guardarAjusteCalls == [.ingreso(1_500_000)])
        #expect(rig.api.guardarAjusteBase == [Self.actual()], "the saved profile travels with it")
        #expect(rig.viewModel.saveState == .saved)
        #expect(rig.counter.saved == 1)
        #expect(rig.viewModel.canSave == false)
    }

    @Test func savingTheDaySendsItAndReportsSuccessOnce() async {
        let rig = makeRig(.diaCorte)
        await rig.viewModel.load()
        rig.viewModel.selectDia(25)
        rig.api.setGuardarAjusteResults([.success(Self.actual(dia: 25))])

        await rig.viewModel.save()

        #expect(rig.api.guardarAjusteCalls == [.diaCorte(25)])
        #expect(rig.viewModel.saveState == .saved)
        #expect(rig.counter.saved == 1)
    }

    @Test func aRejectedSaveKeepsWhatWasTypedWithAGenericMessage() async {
        let rig = makeRig(.ingreso)
        await rig.viewModel.load()
        rig.viewModel.setIncomeText("777000")
        rig.api.setGuardarAjusteResults([.failure(APIError.badStatus(400))])

        await rig.viewModel.save()

        #expect(rig.viewModel.saveState == .failed(.server))
        #expect(rig.viewModel.saveFailureMessage == "No pudimos guardar. Inténtalo de nuevo.")
        #expect(rig.viewModel.incomeText == "777.000")
        #expect(rig.viewModel.canSave == true)
        #expect(rig.counter.saved == 0)
    }

    @Test func connectionAndPlusFailuresKeepTheDay() async {
        let rig = makeRig(.diaCorte)
        await rig.viewModel.load()
        rig.viewModel.selectDia(12)

        rig.api.setGuardarAjusteResults([.failure(URLError(.timedOut))])
        await rig.viewModel.save()
        #expect(rig.viewModel.saveState == .failed(.connection))
        #expect(rig.viewModel.saveFailureMessage == "Problema de conexión. Revisa tu conexión e inténtalo de nuevo.")
        #expect(rig.viewModel.diaCorte == 12)

        rig.api.setGuardarAjusteResults([.failure(APIError.plusRequired(message: "Plus"))])
        await rig.viewModel.save()
        #expect(rig.viewModel.saveState == .failed(.plusRequired))
        #expect(rig.viewModel.saveFailureMessage == PlusRequired.message)
        #expect(rig.viewModel.canSave == true)
    }

    @Test func anExpiredSessionOnSaveShowsNoMessageAndKeepsTheInput() async {
        let rig = makeRig(.ingreso)
        await rig.viewModel.load()
        rig.viewModel.setIncomeText("1")
        rig.api.setGuardarAjusteResults([.failure(APIError.sessionExpired)])

        await rig.viewModel.save()

        #expect(rig.viewModel.saveState == .idle)
        #expect(rig.viewModel.saveFailureMessage == nil)
        #expect(rig.viewModel.income == 1)
        #expect(rig.counter.saved == 0)
    }
}
