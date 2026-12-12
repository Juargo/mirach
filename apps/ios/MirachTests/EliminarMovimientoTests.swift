import Foundation
import Testing
@testable import Mirach

/// Deleting a movement typed by hand (MOV-09), in each place that offers it: the sheet of a bucket
/// detail, the sheet of the Movimientos tab and the actions of an income.
@MainActor
struct EliminarMovimientoTests {
    private let sept = Periodo("2026-09")!

    /// Sample data: t-2 was typed by hand («Manual»), t-1 comes from a cartola.
    private var manual: MovimientoBucket { SampleData.deseosDetalle.grupos[0].transacciones[1] }
    private var fromCartola: MovimientoBucket { SampleData.deseosDetalle.grupos[0].transacciones[0] }

    private final class Counter: @unchecked Sendable {
        var value = 0
    }

    private func makeDetalle(_ api: FakeMirachAPI, reclassified: @escaping @MainActor () -> Void = {})
        -> DetalleBucketViewModel
    {
        DetalleBucketViewModel(api: api, bucket: .deseos, periodo: sept, onReclassified: reclassified)
    }

    // MARK: bucket detail sheet

    @Test func onlyAMovementTypedByHandOffersDeleting() async {
        let viewModel = makeDetalle(FakeMirachAPI())
        await viewModel.load()

        await viewModel.beginReclassify(manual)
        #expect(viewModel.canDeleteSheetMovement)
        viewModel.dismissSheet()

        await viewModel.beginReclassify(fromCartola)
        #expect(viewModel.canDeleteSheetMovement == false)
        viewModel.askToDelete()
        #expect(viewModel.pendingDeletion == nil)
    }

    @Test func askingShowsTheConfirmationAndSendsNothingUntilConfirmed() async {
        let api = FakeMirachAPI()
        let viewModel = makeDetalle(api)
        await viewModel.load()
        await viewModel.beginReclassify(manual)

        viewModel.askToDelete()

        #expect(viewModel.pendingDeletion == manual)
        #expect(api.eliminarMovimientoCalls.isEmpty)
    }

    @Test func cancellingTheConfirmationKeepsTheSheetAndTheMovement() async {
        let api = FakeMirachAPI()
        let viewModel = makeDetalle(api)
        await viewModel.load()
        await viewModel.beginReclassify(manual)
        viewModel.askToDelete()

        viewModel.cancelDeletion()

        #expect(viewModel.pendingDeletion == nil)
        #expect(viewModel.sheetMovement == manual)
        #expect(api.eliminarMovimientoCalls.isEmpty)
    }

    @Test func confirmingDeletesClosesTheSheetAnnouncesAndReadsTheListAndTheResumenAgain() async {
        let api = FakeMirachAPI()
        let reloaded = Counter()
        let viewModel = makeDetalle(api, reclassified: { reloaded.value += 1 })
        await viewModel.load()
        await viewModel.beginReclassify(manual)
        viewModel.askToDelete()

        await viewModel.confirmDeletion()

        #expect(api.eliminarMovimientoCalls == ["t-2"])
        #expect(viewModel.sheetMovement == nil)
        #expect(viewModel.pendingDeletion == nil)
        #expect(viewModel.announcement == "Movimiento eliminado")
        #expect(viewModel.reclassifyingId == nil)
        #expect(reloaded.value == 1)
        #expect(api.detalleCalls.count == 2)
    }

    @Test func aMovementThatIsAlreadyGoneLeavesTheListWithoutDeletingAnythingElse() async {
        let api = FakeMirachAPI()
        api.setEliminarMovimientoResults([.failure(ReclasificarError.movementNotFound)])
        let viewModel = makeDetalle(api)
        await viewModel.load()
        await viewModel.beginReclassify(manual)
        viewModel.askToDelete()

        await viewModel.confirmDeletion()

        #expect(viewModel.sheetMovement == nil)
        #expect(viewModel.pendingDeletion == nil)
        #expect(viewModel.notice == "Ese movimiento ya no existe.")
        #expect(viewModel.announcement == nil)
        #expect(api.detalleCalls.count == 2)
    }

    @Test(arguments: [(URLError(.notConnectedToInternet) as any Error, true), (APIError.badStatus(500) as any Error, false)])
    func aFailureKeepsTheSheetOpenWithAMessageToTryAgain(error: any Error, connection: Bool) async {
        let api = FakeMirachAPI()
        api.setEliminarMovimientoResults([.failure(error)])
        let viewModel = makeDetalle(api)
        await viewModel.load()
        await viewModel.beginReclassify(manual)
        viewModel.askToDelete()

        await viewModel.confirmDeletion()

        #expect(viewModel.sheetMovement == manual)
        #expect(viewModel.sheetNotice == RegistroManualPresentation.deleteFailed(connection: connection))
        #expect(viewModel.reclassifyingId == nil)
        #expect(api.detalleCalls.count == 1)
    }

    @Test func anExpiredSessionShowsNoMessage() async {
        let api = FakeMirachAPI()
        api.setEliminarMovimientoResults([.failure(APIError.sessionExpired)])
        let viewModel = makeDetalle(api)
        await viewModel.load()
        await viewModel.beginReclassify(manual)
        viewModel.askToDelete()

        await viewModel.confirmDeletion()

        #expect(viewModel.sheetNotice == nil)
        #expect(viewModel.notice == nil)
    }

    @Test func aMovementFromACartolaIsNeverDeletedEvenIfConfirmIsCalled() async {
        let api = FakeMirachAPI()
        let viewModel = makeDetalle(api)
        await viewModel.load()
        await viewModel.beginReclassify(fromCartola)

        await viewModel.confirmDeletion()

        #expect(api.eliminarMovimientoCalls.isEmpty)
        #expect(viewModel.sheetMovement == fromCartola)
    }

    @Test func aSecondConfirmWhileTheDeleteRunsSendsNothingMore() async {
        let api = FakeMirachAPI()
        let gate = Gate()
        api.eliminarMovimientoGate = gate
        let viewModel = makeDetalle(api)
        await viewModel.load()
        await viewModel.beginReclassify(manual)
        viewModel.askToDelete()

        let first = Task { await viewModel.confirmDeletion() }
        await gate.waitUntilWaiting()
        await viewModel.confirmDeletion()
        await gate.open()
        await first.value

        #expect(api.eliminarMovimientoCalls == ["t-2"])
    }

    // MARK: Movimientos tab

    @Test func theTabSaysTheMovementWasDeletedAndTellsTheResumen() async {
        let api = FakeMirachAPI(periodosResult: .success([sept]))
        api.setDetalleResults([.success(SampleData.deseosDetalle)], for: .deseos)
        let changed = Counter()
        let viewModel = MovimientosViewModel(api: api, today: sept, onChanged: { changed.value += 1 })
        await viewModel.load()
        let pane = viewModel.pane(.deseos)
        await pane.beginReclassify(manual)
        pane.askToDelete()

        await pane.confirmDeletion()

        #expect(api.eliminarMovimientoCalls == ["t-2"])
        #expect(viewModel.notice == .deleted("Movimiento eliminado"))
        #expect(changed.value == 1)
    }

    // MARK: incomes

    private var manualIncome: Ingreso { SampleData.ingresosSeptiembre.transacciones[1] }
    private var cartolaIncome: Ingreso { SampleData.ingresosSeptiembre.transacciones[0] }

    @Test func onlyAnIncomeTypedByHandCanBeDeleted() async {
        let api = FakeMirachAPI()
        let viewModel = IngresosViewModel(api: api, periodo: sept)

        viewModel.askToDelete(cartolaIncome)
        #expect(viewModel.pendingDeletion == nil)
        await viewModel.confirmDeletion()
        #expect(api.eliminarMovimientoCalls.isEmpty)

        viewModel.askToDelete(manualIncome)
        #expect(viewModel.pendingDeletion == manualIncome)
        #expect(api.eliminarMovimientoCalls.isEmpty)
    }

    @Test func cancellingTheIncomeConfirmationSendsNothing() {
        let api = FakeMirachAPI()
        let viewModel = IngresosViewModel(api: api, periodo: sept)
        viewModel.askToDelete(manualIncome)

        viewModel.cancelDeletion()

        #expect(viewModel.pendingDeletion == nil)
        #expect(api.eliminarMovimientoCalls.isEmpty)
    }

    @Test func confirmingDeletesTheIncomeAnnouncesAndReadsTheListAndTheResumenAgain() async {
        let api = FakeMirachAPI()
        let changed = Counter()
        let viewModel = IngresosViewModel(api: api, periodo: sept, onChanged: { changed.value += 1 })
        await viewModel.load()
        viewModel.askToDelete(manualIncome)

        await viewModel.confirmDeletion()

        #expect(api.eliminarMovimientoCalls == ["i-2"])
        #expect(viewModel.pendingDeletion == nil)
        #expect(viewModel.notice == IngresosViewModel.Notice(text: "Movimiento eliminado"))
        #expect(changed.value == 1)
        #expect(api.ingresosCalls.count == 2)
    }

    @Test func anIncomeThatIsAlreadyGoneIsReadAgainWithAMessage() async {
        let api = FakeMirachAPI()
        api.setEliminarMovimientoResults([.failure(ReclasificarError.movementNotFound)])
        let viewModel = IngresosViewModel(api: api, periodo: sept)
        await viewModel.load()
        viewModel.askToDelete(manualIncome)

        await viewModel.confirmDeletion()

        #expect(viewModel.notice == IngresosViewModel.Notice(text: "Ese movimiento ya no existe.", isFailure: true))
        #expect(api.ingresosCalls.count == 2)
    }

    @Test(arguments: [(URLError(.notConnectedToInternet) as any Error, true), (APIError.badStatus(500) as any Error, false)])
    func anIncomeDeleteFailureIsAMessageAndNothingElseChanges(error: any Error, connection: Bool) async {
        let api = FakeMirachAPI()
        api.setEliminarMovimientoResults([.failure(error)])
        let viewModel = IngresosViewModel(api: api, periodo: sept)
        await viewModel.load()
        viewModel.askToDelete(manualIncome)

        await viewModel.confirmDeletion()

        #expect(viewModel.notice == IngresosViewModel.Notice(
            text: RegistroManualPresentation.deleteFailed(connection: connection), isFailure: true
        ))
        #expect(api.ingresosCalls.count == 1)
    }
}
