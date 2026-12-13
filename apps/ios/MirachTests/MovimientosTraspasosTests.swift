import Foundation
import Testing
@testable import Mirach

/// S2: the entry to screen 25 from Movimientos.
@MainActor
struct MovimientosTraspasosTests {
    private let sept = Periodo("2026-09")!
    private let agosto = Periodo("2026-08")!

    private func fake(_ traspasos: [Result<TraspasosSugeridos, any Error>]) -> FakeMirachAPI {
        let api = FakeMirachAPI(periodosResult: .success([sept, agosto]))
        api.setTraspasosResults(traspasos)
        return api
    }

    private func make(_ api: FakeMirachAPI, changed: @escaping @MainActor () -> Void = {}) -> MovimientosViewModel {
        MovimientosViewModel(api: api, today: sept, onChanged: changed)
    }

    @Test func theEntryCountsTheSuggestionsOfTheMonthShown() async {
        let api = fake([.success(SampleData.traspasosSeptiembre)])
        let vm = make(api)

        await vm.load()

        #expect(vm.state == .loaded)
        #expect(vm.traspasosPendientes == 2)
        #expect(api.traspasosCalls == [sept])
    }

    @Test func theEntryIsHiddenWhenThereAreNoSuggestions() async {
        let vm = make(fake([.success(TraspasosSugeridos(periodo: sept, sugerencias: []))]))

        await vm.load()

        #expect(vm.traspasosPendientes == 0)
    }

    @Test func aFailedCallNeverBlocksTheTab() async {
        let vm = make(fake([.failure(URLError(.notConnectedToInternet))]))

        await vm.load()

        #expect(vm.state == .loaded)
        #expect(vm.traspasosPendientes == 0)
    }

    @Test func aMonthWithoutPlusHidesTheEntryAndKeepsTheTab() async {
        let vm = make(fake([.failure(APIError.plusRequired(message: "Plus"))]))

        await vm.load()

        #expect(vm.state == .loaded)
        #expect(vm.traspasosPendientes == 0)
    }

    @Test func changingTheMonthAsksForTheNewMonthAndDropsTheOldCount() async {
        let api = fake([
            .success(SampleData.traspasosSeptiembre),
            .success(TraspasosSugeridos(periodo: agosto, sugerencias: [SampleData.traspasosSeptiembre.sugerencias[0]])),
        ])
        let vm = make(api)
        await vm.load()

        await vm.select(agosto)

        #expect(api.traspasosCalls == [sept, agosto])
        #expect(vm.traspasosPendientes == 1)
    }

    @Test func aPullToRefreshCountsAgain() async {
        let api = fake([
            .success(SampleData.traspasosSeptiembre),
            .success(TraspasosSugeridos(periodo: sept, sugerencias: [])),
        ])
        let vm = make(api)
        await vm.load()

        await vm.refresh()

        #expect(vm.traspasosPendientes == 0)
    }

    @Test func comingBackFromScreen25TellsTheResumenAndReadsTheTabAgain() async {
        var changes = 0
        let api = fake([
            .success(SampleData.traspasosSeptiembre),
            .success(TraspasosSugeridos(periodo: sept, sugerencias: [])),
        ])
        let vm = make(api) { changes += 1 }
        await vm.load()
        let callsBefore = api.detalleCalls.count

        await vm.traspasosChanged()

        #expect(changes == 1)
        #expect(api.detalleCalls.count > callsBefore)
        #expect(vm.traspasosPendientes == 0)
    }
}
