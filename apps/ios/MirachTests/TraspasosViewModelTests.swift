import Foundation
import Testing
@testable import Mirach

@MainActor
struct TraspasosViewModelTests {
    private let sept = Periodo("2026-09")!
    private var first: TraspasoSugerido { SampleData.traspasosSeptiembre.sugerencias[0] }
    private var second: TraspasoSugerido { SampleData.traspasosSeptiembre.sugerencias[1] }

    private func fake(_ results: [Result<TraspasosSugeridos, any Error>]? = nil) -> FakeMirachAPI {
        let api = FakeMirachAPI()
        api.setTraspasosResults(results ?? [.success(SampleData.traspasosSeptiembre)])
        return api
    }

    private func make(_ api: FakeMirachAPI, periodo: Periodo? = nil, changed: @escaping @MainActor () -> Void = {}) -> TraspasosViewModel {
        TraspasosViewModel(api: api, periodo: periodo, onChanged: changed)
    }

    private func loaded(_ api: FakeMirachAPI, changed: @escaping @MainActor () -> Void = {}) async -> TraspasosViewModel {
        let vm = make(api, changed: changed)
        await vm.load()
        return vm
    }

    // MARK: S1 the list

    @Test func listsTheSuggestionsOfTheMonthTheApiAnsweredFor() async {
        let api = fake()
        let vm = make(api)
        #expect(vm.state == .loading)

        await vm.load()

        #expect(vm.state == .loaded)
        #expect(vm.sugerencias == SampleData.traspasosSeptiembre.sugerencias)
        #expect(vm.periodo == sept)
        // No month asked for: the API resolves the latest one.
        #expect(api.traspasosCalls == [nil])
    }

    @Test func asksForTheMonthItWasOpenedWith() async {
        let api = fake()
        let vm = make(api, periodo: sept)

        await vm.load()

        #expect(api.traspasosCalls == [sept])
    }

    @Test func aMonthWithNothingToReviewIsLoadedAndEmpty() async {
        let vm = await loaded(fake([.success(TraspasosSugeridos(periodo: sept, sugerencias: []))]))

        #expect(vm.state == .loaded)
        #expect(vm.sugerencias.isEmpty)
    }

    @Test func aLoadErrorOffersToTryAgain() async {
        let api = fake([.failure(URLError(.notConnectedToInternet)), .success(SampleData.traspasosSeptiembre)])
        let vm = make(api)

        await vm.load()
        #expect(vm.state == .failed(.connection))

        await vm.retry()
        #expect(vm.state == .loaded)
        #expect(vm.sugerencias.count == 2)
    }

    @Test func aServerErrorOnLoadIsAServerFailure() async {
        let vm = await loaded(fake([.failure(APIError.badStatus(503))]))

        #expect(vm.state == .failed(.server))
    }

    @Test func aMonthOutsideThePlanIsNotRetryable() async {
        let vm = await loaded(fake([.failure(APIError.plusRequired(message: "Plus"))]))

        #expect(vm.state == .failed(.plusRequired))
    }

    @Test func anExpiredSessionShowsNothingBecauseTheRootIsSwitchingToSignIn() async {
        let vm = await loaded(fake([.failure(APIError.sessionExpired)]))

        #expect(vm.state == .loading)
        #expect(vm.notice == nil)
    }

    @Test func loadIfNeededDoesNotReadAFinishedLoadAgain() async {
        let api = fake()
        let vm = await loaded(api)

        await vm.loadIfNeeded()

        #expect(api.traspasosCalls.count == 1)
    }

    // MARK: S1 confirm

    @Test func confirmingSendsTheIdsRemovesThePairAndOffersToUndo() async {
        let api = fake()
        let vm = await loaded(api)

        await vm.confirm(first)

        #expect(api.confirmarTraspasoCalls == [.init(cargoId: "c-1", abonoId: "a-1")])
        #expect(vm.sugerencias == [second])
        #expect(vm.notice == .confirmed("Traspaso confirmado", undo: .init(traspasoId: "tr-1")))
        #expect(vm.hasChanged)
        #expect(vm.savingId == nil)
    }

    @Test func undoingDeletesTheTransferWithTheReturnedIdAndReadsThePairsAgain() async {
        let api = fake([.success(SampleData.traspasosSeptiembre)])
        api.setConfirmarTraspasoResults([.success("tr-42")])
        let vm = await loaded(api)
        await vm.confirm(first)
        api.setTraspasosResults([.success(SampleData.traspasosSeptiembre)])

        await vm.undo()

        #expect(api.deshacerTraspasoCalls == ["tr-42"])
        #expect(api.traspasosCalls.count == 2)
        #expect(vm.sugerencias == SampleData.traspasosSeptiembre.sugerencias)
        #expect(vm.notice == nil)
    }

    @Test func undoingWithNothingToUndoDoesNothing() async {
        let api = fake()
        let vm = await loaded(api)

        await vm.undo()

        #expect(api.deshacerTraspasoCalls.isEmpty)
    }

    // MARK: S1 discard

    @Test func discardingRemovesThePairAndSaysItIsPermanentWithoutUndo() async {
        let api = fake()
        let vm = await loaded(api)

        await vm.discard(first)

        #expect(api.descartarTraspasoCalls == [.init(cargoId: "c-1", abonoId: "a-1")])
        #expect(vm.sugerencias == [second])
        #expect(vm.notice == .discarded("No volveremos a sugerir este par."))
        #expect(vm.hasChanged)
        // A discard has nothing to undo: «Deshacer» is not offered and does nothing.
        await vm.undo()
        #expect(api.deshacerTraspasoCalls.isEmpty)
    }

    // MARK: S7 errors

    @Test func aConflictSaysSoKeepsOnlyWhatTheApiStillSuggestsAndReadsTheListAgain() async {
        let api = fake([
            .success(SampleData.traspasosSeptiembre),
            .success(TraspasosSugeridos(periodo: sept, sugerencias: [SampleData.traspasosSeptiembre.sugerencias[1]])),
        ])
        api.setConfirmarTraspasoResults([.failure(TraspasoError.alreadyInTransfer)])
        let vm = await loaded(api)

        await vm.confirm(first)

        #expect(vm.notice == .failure("Uno de estos movimientos ya está en otro traspaso."))
        #expect(vm.sugerencias == [second])
        #expect(api.traspasosCalls.count == 2)
        #expect(!vm.hasChanged)
    }

    @Test func aMovementThatIsGoneAndAPairThatNoLongerQualifyAlsoReloadTheList() async {
        let cases: [(TraspasoError, String)] = [
            (.movementNotFound, "Ese movimiento ya no existe."),
            (.criteriaNotMet, "Estos movimientos ya no forman un traspaso."),
        ]
        for (error, text) in cases {
            let api = fake()
            api.setDescartarTraspasoResults([.failure(error)])
            let vm = await loaded(api)

            await vm.discard(first)

            #expect(vm.notice == .failure(text))
            #expect(api.traspasosCalls.count == 2)
            #expect(vm.sugerencias.count == 2)
        }
    }

    @Test func aFailedUndoSaysSoAndReloadsWhenThePairIsTheProblem() async {
        let api = fake()
        api.setDeshacerTraspasoResults([.failure(TraspasoError.movementNotFound)])
        let vm = await loaded(api)
        await vm.confirm(first)

        await vm.undo()

        #expect(vm.notice == .failure("Ese movimiento ya no existe."))
        #expect(api.traspasosCalls.count == 2)
    }

    @Test func aConnectionFailureKeepsTheListAndSaysSoWithoutReading() async {
        let api = fake()
        api.setConfirmarTraspasoResults([.failure(URLError(.notConnectedToInternet))])
        let vm = await loaded(api)

        await vm.confirm(first)

        #expect(vm.notice == .failure("No pudimos guardar el cambio. Revisa tu conexión e inténtalo de nuevo."))
        #expect(vm.sugerencias.count == 2)
        #expect(api.traspasosCalls.count == 1)
        #expect(!vm.hasChanged)
    }

    @Test func anyOtherFailureSaysTryAgainOnConfirmDiscardAndUndo() async {
        let api = fake()
        api.setConfirmarTraspasoResults([.failure(APIError.badStatus(500))])
        api.setDescartarTraspasoResults([.failure(APIError.badStatus(500))])
        api.setDeshacerTraspasoResults([.failure(APIError.badStatus(500))])
        let vm = await loaded(api)

        await vm.confirm(first)
        #expect(vm.notice == .failure("No pudimos guardar el cambio. Inténtalo de nuevo."))
        await vm.discard(second)
        #expect(vm.notice == .failure("No pudimos guardar el cambio. Inténtalo de nuevo."))
        #expect(vm.sugerencias.count == 2)

        api.setConfirmarTraspasoResults([.success("tr-1")])
        await vm.confirm(first)
        await vm.undo()
        #expect(vm.notice == .failure("No pudimos guardar el cambio. Inténtalo de nuevo."))
    }

    @Test func anExpiredSessionOnAWriteShowsNoMessage() async {
        let api = fake()
        api.setConfirmarTraspasoResults([.failure(APIError.sessionExpired)])
        let vm = await loaded(api)

        await vm.confirm(first)

        #expect(vm.notice == nil)
        #expect(vm.sugerencias.count == 2)
    }

    @Test func aSecondActionWhileOneIsOnItsWayIsIgnored() async {
        let api = fake()
        let gate = Gate()
        api.traspasoGate = gate
        let vm = await loaded(api)

        let slow = Task { await vm.confirm(first) }
        await gate.waitUntilWaiting()
        #expect(vm.savingId == first.id)
        await vm.discard(second)
        await gate.open()
        await slow.value

        #expect(api.descartarTraspasoCalls.isEmpty)
        #expect(vm.sugerencias == [second])
    }

    // MARK: S7 returning to the host

    @Test func leavingAfterAChangeTellsTheHostOnceToReadAgain() async {
        var changes = 0
        let vm = await loaded(fake()) { changes += 1 }

        vm.finish()
        #expect(changes == 0)

        await vm.confirm(first)
        vm.finish()
        vm.finish()
        #expect(changes == 1)
    }

    @Test func aFailedWriteLeavesTheHostAlone() async {
        var changes = 0
        let api = fake()
        api.setDescartarTraspasoResults([.failure(APIError.badStatus(500))])
        let vm = await loaded(api) { changes += 1 }

        await vm.discard(first)
        vm.finish()

        #expect(changes == 0)
    }

    // MARK: S2 entry counts

    @Test func theEntryCountsThePairsOfTheMonth() async {
        let api = fake()

        #expect(await TraspasosEntry.count(api: api, periodo: sept) == 2)
        #expect(api.traspasosCalls == [sept])
    }

    @Test func theEntryIsHiddenWhenTheCallFailsOrReturnsNone() async {
        #expect(await TraspasosEntry.count(api: fake([.failure(URLError(.notConnectedToInternet))]), periodo: nil) == 0)
        #expect(await TraspasosEntry.count(api: fake([.failure(APIError.plusRequired(message: "Plus"))]), periodo: nil) == 0)
        #expect(await TraspasosEntry.count(
            api: fake([.success(TraspasosSugeridos(periodo: sept, sugerencias: []))]), periodo: nil
        ) == 0)
    }
}
